//go:build cgo

package main

import (
	"path/filepath"
	"reflect"
	"testing"
)

func TestAccountUndoAcrossDevices(t *testing.T) {
	path := filepath.Join(t.TempDir(), "undo.db")
	c := accountFixture(t, path)
	const one = `{"uid":1,"generation":1}`
	const two = `{"uid":1,"generation":2}`
	c.call("undo", one, 401)
	if c.call("register", createPlayer, 200).User.CanUndo {
		t.Fatal("fresh account has a reset")
	}
	c.call("undo", one, 409)
	c.call("journal", `{"uid":1,"generation":1,"birds":[{"bird":0,"score":95,"site":1}]}`, 200)
	second := *c
	second.cookie = nil
	second.call("login", `{"login":"birder","password":"testing!one"}`, 200)
	second.call("journal", `{"uid":1,"generation":1,"birds":[{"bird":1,"score":60,"site":2},{"bird":359,"score":82}]}`, 200)

	// Ignore the successful response, as when a phone loses connectivity
	// after SQLite commits but before the browser gets the new generation.
	c.call("reset", one, 200)
	if err := c.a.Close(); err != nil {
		t.Fatal(err)
	}
	c = accountFixture(t, path)
	c.cookie = second.cookie
	state := c.call("me", "", 200)
	if !state.User.CanUndo || state.User.Generation != 2 || len(state.Birds) != 0 {
		t.Fatal("reset was not recoverable after process restart")
	}
	c.call("undo", `{"uid":2,"generation":2}`, 409)
	c.call("undo", one, 409)
	c.call("reset", one, 409)
	c.call("journal", `{"uid":1,"generation":2,"birds":[{"bird":0,"score":90,"site":2},{"bird":1,"score":98,"site":1},{"bird":7,"score":42,"site":2}]}`, 200)
	got := c.call("undo", two, 200)
	want := []birdRecord{{0, 95, 3}, {1, 98, 3}, {7, 42, 2}, {359, 82, 0}}
	if got.User.CanUndo || got.User.Generation != 2 || !reflect.DeepEqual(got.Birds, want) {
		t.Fatalf("undo lost records or scores: %+v", got.Birds)
	}
	c.call("undo", two, 409)
	c.call("journal", `{"uid":1,"generation":1,"birds":[{"bird":22,"score":99}]}`, 409)
	got = c.call("me", "", 200)
	if got.User.CanUndo || got.User.Generation != 2 || !reflect.DeepEqual(got.Birds, want) {
		t.Fatal("stale request changed restored data")
	}
}

func TestAccountUndoReplacesOnlyPreviousRound(t *testing.T) {
	c := accountFixture(t, ":memory:")
	c.call("register", createPlayer, 200)
	c.call("journal", `{"uid":1,"generation":1,"birds":[{"bird":8,"score":95}]}`, 200)
	c.call("reset", `{"uid":1,"generation":1}`, 200)
	c.call("journal", `{"uid":1,"generation":2,"birds":[{"bird":9,"score":73}]}`, 200)
	c.call("reset", `{"uid":1,"generation":2}`, 200)
	c.call("undo", `{"uid":1,"generation":2}`, 409)
	got := c.call("undo", `{"uid":1,"generation":3}`, 200)
	if !reflect.DeepEqual(got.Birds, []birdRecord{{9, 73, 0}}) {
		t.Fatalf("unexpected previous round: %+v", got.Birds)
	}
	c.call("reset", `{"uid":1,"generation":3}`, 200)
	empty := c.call("reset", `{"uid":1,"generation":4}`, 200)
	if !empty.User.CanUndo || empty.User.Generation != 5 {
		t.Fatal("missing empty-round marker")
	}
	got = c.call("undo", `{"uid":1,"generation":5}`, 200)
	if got.User.CanUndo || len(got.Birds) != 0 {
		t.Fatal("empty round resurrected older birds")
	}
}

func TestAccountUndoTransactions(t *testing.T) {
	c := accountFixture(t, ":memory:")
	c.call("register", createPlayer, 200)
	c.call("journal", `{"uid":1,"generation":1,"birds":[{"bird":18,"score":78}]}`, 200)
	c.call("reset", `{"uid":1,"generation":1}`, 200)
	c.call("journal", `{"uid":1,"generation":2,"birds":[{"bird":19,"score":89}]}`, 200)
	const two = `{"uid":1,"generation":2}`
	// Inject a late write error into each operation in this in-memory DB.
	for _, tc := range []struct{ op, event string }{
		{"reset", "BEFORE UPDATE OF generation ON accounts"},
		{"undo", "BEFORE DELETE ON journal_resets"},
	} {
		if _, err := c.a.db.Exec("CREATE TEMP TRIGGER abort_write " + tc.event + " BEGIN SELECT RAISE(ABORT,'test failure'); END"); err != nil {
			t.Fatal(err)
		}
		c.call(tc.op, two, 503)
		if _, err := c.a.db.Exec("DROP TRIGGER abort_write"); err != nil {
			t.Fatal(err)
		}
		got := c.call("me", "", 200)
		if !got.User.CanUndo || got.User.Generation != 2 || !reflect.DeepEqual(got.Birds, []birdRecord{{19, 89, 0}}) {
			t.Fatalf("partial %s committed: %+v", tc.op, got.Birds)
		}
	}
	got := c.call("undo", two, 200)
	if !reflect.DeepEqual(got.Birds, []birdRecord{{18, 78, 0}, {19, 89, 0}}) {
		t.Fatalf("backup damaged after rollback: %+v", got.Birds)
	}
}
