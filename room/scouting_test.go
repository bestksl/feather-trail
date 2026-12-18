package main

import (
	"encoding/json"
	"testing"
	"time"
)

func TestPrivateReportsAndReconnect(t *testing.T) {
	r := newRoom()
	lead := enter(t, r, "蓝队找鸟", 0)
	scribe := enter(t, r, "记录", 0)
	user := joining("主拍", 0)
	user.who = &accountUser{ID: 11}
	photographer, _ := r.join(user)
	red := enter(t, r, "对方", 1)
	now := time.Now()
	if note := r.update(lead, message{Type: "start", Seconds: 600}, now); note != "" {
		t.Fatal(note)
	}
	mark := message{Type: "report", Bird: ptr(18), Match: r.race.Match, X: ptr(1.3), Z: ptr(-3.5)}
	r.update(lead, mark, now)
	r.update(scribe, message{Type: "claim", Bird: mark.Bird, Match: mark.Match}, now)
	r.broadcast(now)
	var own, other state
	if json.Unmarshal(<-lead.frames, &own) != nil || json.Unmarshal(<-red.frames, &other) != nil || len(other.Intel) != 0 || own.Intel[18].Recorder != "记录" {
		t.Fatal("team report was lost or leaked")
	}
	shot := message{Type: "shot", Bird: mark.Bird, Match: mark.Match}
	r.update(photographer, shot, now.Add(time.Second))
	r.update(photographer, shot, now.Add(2*time.Second))
	if photographer.First != 1 || photographer.Kinds != 1 || lead.Assists != 1 || scribe.Logs != 1 || red.Assists != 0 || len(r.race.intel[0]) > 0 {
		t.Fatal("incorrect team contribution")
	}
	r.leave(photographer)
	user.Team = ptr(1)
	again, code := r.join(user)
	if code != "" || again.Team != 0 || again.Kinds != 1 || again.First != 1 {
		t.Fatal("lost personal score or changed sides on reconnect")
	}
	r.update(again, shot, now.Add(3*time.Second))
	if again.Kinds != 1 || len(r.race.Teams[0]) != 1 {
		t.Fatal("counted duplicate after reconnect")
	}
	mark.Bird = ptr(19)
	r.update(lead, mark, now.Add(4*time.Second))
	shot.Bird = mark.Bird
	r.update(again, shot, now.Add(31*time.Second))
	if lead.Assists != 1 || again.First != 2 {
		t.Fatal("expired intel credited")
	}
	r.update(lead, message{Type: "launch", Bird: ptr(18)}, now)
	start := r.departures[18]
	r.update(red, message{Type: "launch", Bird: ptr(18)}, now.Add(2*time.Second))
	if start != r.departures[18] {
		t.Fatal("launch cooldown bypassed")
	}
	r.update(red, message{Type: "launch", Bird: ptr(18)}, now.Add(6*time.Second))
	if r.departures[18] <= start+5 {
		t.Fatal("next launch failed")
	}
}
