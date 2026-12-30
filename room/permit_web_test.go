//go:build cgo

package main

import (
	"net/http"
	"path/filepath"
	"testing"
)

func TestWebOnlyDrivingKeepsSchema(t *testing.T) {
	path := filepath.Join(t.TempDir(), "accounts.sqlite3")
	open := func(enable bool, want int) *testAccount {
		t.Helper()
		a, err := openServerAccounts(path, enable)
		if err != nil {
			t.Fatal(err)
		}
		var v int
		if err = a.db.QueryRow("PRAGMA user_version").Scan(&v); err != nil || v != want || a.webOnly != (want == 1) {
			t.Fatalf("schema %d, webOnly %v: %v", v, a.webOnly, err)
		}
		var partial int
		if err = a.db.QueryRow("SELECT COUNT(*) FROM sqlite_master WHERE name='wechat_challenge_active_code'").Scan(&partial); err != nil || partial != want-1 {
			t.Fatalf("unexpected cloud migration %d: %v", partial, err)
		}
		mux := http.NewServeMux()
		a.routes(mux, true)
		return &testAccount{t: t, a: a, handler: mux}
	}
	c := open(false, 1)
	if u := c.call("register", createPlayer, 200).User; u == nil || u.RoadPermit != 1 {
		t.Fatal("missing permit")
	}
	c.call("journal", `{"uid":1,"generation":1,"birds":[{"bird":0,"score":90,"site":1}]}`, 200)
	c.call("driving", `{"uid":1,"version":1,"action":"sign"}`, 200)
	c.call("driving", `{"uid":1,"version":1,"action":"stop","previous":0}`, 200)
	keep := c.cookie
	if err := c.a.Close(); err != nil {
		t.Fatal(err)
	}
	var stop int64
	for _, flag := range []struct {
		enable  bool
		version int
	}{{false, 1}, {true, 2}, {false, 2}} {
		client := open(flag.enable, flag.version)
		client.cookie = keep
		if u := client.call("me", "", 200).User; u == nil || u.ID != 1 || u.RoadPermit != permitVersion {
			t.Fatal("session lost")
		}
		var n int
		var stamp int64
		if err := client.a.db.QueryRow("SELECT stop_ms,(SELECT count(*) FROM journal WHERE uid=1) FROM park_driver WHERE uid=1").Scan(&stamp, &n); err != nil || stamp == 0 || n != 1 || stop != 0 && stamp != stop {
			t.Fatalf("lost permit or journal: %v", err)
		}
		stop = stamp
		if flag.version == 2 {
			if err := client.a.db.QueryRow("SELECT count(*) FROM cloud_revisions WHERE uid=1").Scan(&n); err != nil || n != 1 {
				t.Fatal("cloud migration missing", err)
			}
		}
		if err := client.a.Close(); err != nil {
			t.Fatal(err)
		}
	}
}
