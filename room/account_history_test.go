//go:build cgo

package main

import (
	"encoding/json"
	"fmt"
	"net/http/httptest"
	"path/filepath"
	"reflect"
	"sync"
	"testing"
	"time"
)

func (c *testAccount) history() matchHistory {
	c.t.Helper()
	w := httptest.NewRecorder()
	c.handler.ServeHTTP(w, c.req("history", ""))
	var res matchHistory
	if w.Code != 200 || w.Header().Get("Cache-Control") != "private, no-store" ||
		json.Unmarshal(w.Body.Bytes(), &res) != nil || !res.Enabled || res.UID < 1 || res.Rows == nil {
		c.t.Fatal("invalid private match history", w.Code)
	}
	return res
}
func TestAccountHistory(t *testing.T) {
	path := filepath.Join(t.TempDir(), "matches.db")
	first := accountFixture(t, path)
	second, third := *first, *first
	first.call("history", "", 401)
	first.call("register", createPlayer, 200)
	second.call("register", `{"login":"peach","password":"testing!two","name":"桃子"}`, 200)
	third.call("register", `{"login":"banana","password":"testing!three","name":"香蕉"}`, 200)
	a := first.a
	me := a.user(first.req("me", ""))
	friend := a.user(second.req("me", ""))
	rival := a.user(third.req("me", ""))
	ended := time.Now().Truncate(time.Millisecond)
	s := matchSummary{Match: "one", Ended: ended, Seconds: 60, Blue: 2, Red: 0,
		Players: []matchParticipant{{Who: friend, Team: 0}, {Who: rival, Team: 1}, {Who: nil, Team: 1}}}
	for _, shot := range []struct {
		who        *accountUser
		team, bird int
	}{
		{me, 0, 18}, {me, 0, 18}, {me, 1, 18}, {me, 0, 0}, {friend, 0, 18},
	} {
		if err := a.record(shot.who, s.Match, shot.bird, shot.team); err != nil {
			t.Fatal(err)
		}
	}
	if h := first.history(); h.Total != 0 || len(h.Rows) != 0 {
		t.Fatal("unfinished match visible")
	}
	if err := a.finishMatch(s); err != nil {
		t.Fatal(err)
	}
	// A timer retry cannot overwrite an already committed result.
	s.Red = 4
	if err := a.finishMatch(s); err != nil {
		t.Fatal(err)
	}
	for i, tc := range []struct {
		player *testAccount
		team   int
		result string
		birds  []int
	}{
		{first, 0, "win", []int{0, 18}}, {&second, 0, "win", []int{18}}, {&third, 1, "loss", []int{}},
	} {
		h := tc.player.history()
		want := historyEntry{Match: s.Match, Ended: ended.UnixMilli(), Seconds: 60, Blue: 2, Red: 0, Team: tc.team, Kinds: len(tc.birds), Birds: tc.birds, Result: tc.result}
		if h.UID != int64(i+1) || h.Total != 1 || len(h.Rows) != 1 || !reflect.DeepEqual(h.Rows[0], want) {
			t.Fatalf("player %d history %+v, want %+v", i, h, want)
		}
	}
	// A finalization and pre-deadline writes can be interleaved across sockets.
	s = matchSummary{Match: "two", Ended: ended.Add(time.Minute), Seconds: 60, Blue: 1, Red: 1, Players: []matchParticipant{{me, 1}, {rival, 0}}}
	var wg sync.WaitGroup
	wg.Add(1)
	go func() {
		defer wg.Done()
		if err := a.finishMatch(s); err != nil {
			t.Error(err)
		}
	}()
	for i := 0; i < 6; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if err := a.record(me, s.Match, 18, 1); err != nil {
				t.Error(err)
			}
		}()
	}
	wg.Wait()
	first.call("reset", `{"uid":1,"generation":1}`, 200)
	if err := a.Close(); err != nil {
		t.Fatal(err)
	}
	reopened := accountFixture(t, path)
	reopened.cookie = first.cookie
	h := reopened.history()
	if h.Total != 2 || len(h.Rows) != 2 || h.Rows[0].Result != "draw" || h.Rows[0].Match != "two" ||
		h.Rows[0].Team != 1 || !reflect.DeepEqual(h.Rows[0].Birds, []int{18}) || h.Rows[1].Kinds != 2 {
		t.Fatalf("result after reopen %+v", h)
	}
	if u := reopened.call("me", "", 200).User; u.Count != 2 {
		t.Fatal("repeat changed lifetime total")
	}
}

func TestAccountHistoryLimitAndRevocation(t *testing.T) {
	c := accountFixture(t, ":memory:")
	c.call("register", createPlayer, 200)
	u := c.a.user(c.req("me", ""))
	s := matchSummary{Seconds: 180, Blue: 1, Red: 2, Players: []matchParticipant{{u, 1}}}
	for i := 1; i <= 12; i++ {
		s.Match = fmt.Sprint(i)
		s.Ended = time.Unix(int64(i)*180, 0)
		if err := c.a.finishMatch(s); err != nil {
			t.Fatal(err)
		}
	}
	c.call("logout", `{"uid":1}`, 200)
	c.call("history", "", 401)
	s.Match = "expired"
	if err := c.a.record(u, s.Match, 18, 1); err == nil {
		t.Fatal("expired session created history")
	}
	if err := c.a.finishMatch(s); err != nil {
		t.Fatal(err)
	}
	c.call("login", `{"login":"birder","password":"testing!one"}`, 200)
	h := c.history()
	if h.Total != 12 || len(h.Rows) != 10 || h.Rows[0].Match != "12" || h.Rows[9].Match != "3" || h.Rows[0].Result != "win" {
		t.Fatalf("incorrect pagination or revoked session included %+v", h)
	}
}
