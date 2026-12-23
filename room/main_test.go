package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gorilla/websocket"
)

func ptr[T any](n T) *T { return &n }

func joining(name string, side int) message {
	return message{Type: "join", Name: name, Team: ptr(side), Skin: "dune"}
}

func enter(t *testing.T, r *room, name string, side int) *member {
	t.Helper()
	p, code := r.join(joining(name, side))
	if code != "" {
		t.Fatalf("join %s: %s", name, code)
	}
	return p
}

func TestConcurrentCapacity(t *testing.T) {
	r := newRoom()
	ready := make(chan struct{})
	var wg sync.WaitGroup
	for i := 0; i < 100; i++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			<-ready
			_, code := r.join(joining(fmt.Sprintf("玩家%d", i), -1))
			if code != "" && code != "full" {
				t.Errorf("Unexpected response %s", code)
			}
		}(i)
	}
	close(ready)
	wg.Wait()
	sides, leader := r.sides()
	if sides != [2]int{3, 3} || leader != 1 {
		t.Fatalf("bad capacity %v leader=%d", sides, leader)
	}
	if _, code := r.join(joining("第七位", -1)); code != "full" {
		t.Fatal(code)
	}
	for i, p := range r.members {
		if p == nil || p.ID != i+1 || p.Team != i%2 || p.X != spawns[i][0] || p.Z != spawns[i][1] {
			t.Fatalf("bad spawn in slot %d", i)
		}
	}
	first := r.members[0]
	r.leave(first)
	replacement := enter(t, r, first.Name, -1)
	r.leave(first) // A stale cleanup cannot remove the replacement.
	sides, leader = r.sides()
	if sides != [2]int{3, 3} || replacement.ID != 1 || replacement.Team != 0 || leader != 2 {
		t.Fatal("reused seat, balance or succession failed")
	}
}

func TestAdmission(t *testing.T) {
	r := newRoom()
	for _, n := range []string{"", "含 空格", "12345678901", "玩家\n", "<tag>", "200号*", "\u200b", "🦆"} {
		if _, err := r.join(joining(n, -1)); err != "name" {
			t.Fatalf("accepted %q", n)
		}
	}
	for _, side := range []int{-2, 2, 8} {
		if _, err := r.join(joining("id", side)); err != "invalid" {
			t.Fatal(side)
		}
	}
	enter(t, r, "白头鹎_1-aB", 0)
	if _, code := r.join(joining("白头鹎_1-Ab", 1)); code != "taken" {
		t.Fatal("same name on other team")
	}
	enter(t, r, "B", 0)
	enter(t, r, "C", 0)
	if _, code := r.join(joining("E", 0)); code != "team" {
		t.Fatal("four blue players")
	}
	if p := enter(t, r, "蓝绿色", -1); p.Team != 1 {
		t.Fatal("unbalanced join")
	}
}

func TestPoseAndSlowSubscribers(t *testing.T) {
	r := newRoom()
	p := enter(t, r, "甲", 0)
	q := enter(t, r, "乙", 1)
	now := time.Now()
	pose := message{Type: "pose", X: ptr(2.0), Z: ptr(5.5), Yaw: ptr(-.3), Pitch: ptr(.4), Lift: ptr(1.0), White: true, Long: true, Skin: "lake", Rig: 256, Wrap: 3}
	r.update(p, pose, now)
	want := p.player
	if want.Lift != 1 || want.Z != 5.5 || want.Yaw != -.3 || want.Skin != "lake" || !want.Long || !want.White || want.Rig != 256 || want.Wrap != 3 {
		t.Fatalf("%+v", want)
	}
	for _, bad := range []string{
		`{"type":"pose","x":0,"z":0,"yaw":0,"pitch":0}`,
		`{"type":"pose","x":999,"z":1,"yaw":0,"pitch":0,"lift":0}`,
		`{"type":"pose","x":0,"z":1,"yaw":0,"pitch":0,"lift":-0.1}`,
		`{"type":"pose","x":0,"z":1,"yaw":0,"pitch":0,"lift":1.01}`,
		`{"type":"pose","x":0,"z":1,"yaw":0,"pitch":0,"lift":0,"skin":"unknown"}`,
		`{"type":"pose","x":0,"z":1,"yaw":0,"pitch":0,"lift":0,"rig":257}`,
		`{"type":"pose","x":0,"z":1,"yaw":0,"pitch":0,"lift":0,"wrap":4}`,
	} {
		var badPose message
		if err := json.Unmarshal([]byte(bad), &badPose); err != nil {
			t.Fatal(err)
		}
		r.update(p, badPose, now)
		if p.player != want {
			t.Fatalf("bad input accepted %s", bad)
		}
	}
	for i := 0; i < 100; i++ {
		pose.X = ptr(float64(i) / 10)
		r.update(p, pose, now)
		r.broadcast(now)
	}
	if len(q.frames) != 1 || len(p.frames) != 1 {
		t.Fatal("unbounded queue")
	}
	var scene state
	if err := json.Unmarshal(<-q.frames, &scene); err != nil || len(scene.Players) != 2 || scene.Players[0].X != 9.9 || scene.Players[0].Rig != 256 || scene.Players[0].Wrap != 3 || scene.Race != nil {
		t.Fatalf("bad frame %+v", scene)
	}
	r.broadcast(now)
	if len(q.frames) != 0 {
		t.Fatal("redundant frame")
	}
}

func TestRace(t *testing.T) {
	r := newRoom()
	blue := enter(t, r, "甲", 0)
	now := time.Now()
	start := message{Type: "start", Seconds: 60}
	if r.update(blue, start, now) == "" {
		t.Fatal("empty opposing team")
	}
	red := enter(t, r, "乙", 1)
	p := enter(t, r, "丙", 0)
	if r.update(red, start, now) == "" {
		t.Fatal("non-leader started race")
	}
	if r.update(blue, message{Type: "start", Seconds: 30}, now) == "" {
		t.Fatal("invalid time")
	}
	if note := r.update(blue, start, now); note != "" {
		t.Fatal(note)
	}
	if r.update(blue, start, now) == "" {
		t.Fatal("race overwritten")
	}
	shoot := func(p *member, bird int, delta time.Duration) {
		r.update(p, message{Type: "shot", Bird: ptr(bird)}, now.Add(delta))
	}
	for _, id := range []int{3, 224, 245} {
		if !summerBird(id) || resident(id) {
			t.Fatalf("wrong canopy flock race or departure eligibility for %d", id)
		}
	}
	shoot(blue, 0, 0)
	shoot(blue, 352, time.Millisecond)
	shoot(blue, 0, time.Second)
	shoot(p, 0, time.Second)
	shoot(red, 0, time.Second)
	shoot(red, -1, 2*time.Second)
	shoot(red, 360, 2*time.Second)
	shoot(red, 359, 3*time.Second)
	shoot(blue, 4, 3*time.Second) // visiting bird, not in the summer race
	shoot(red, 352, 4*time.Second)
	shoot(p, 1, 60*time.Second)
	r.broadcast(now.Add(60 * time.Second))
	g := r.race
	// An event timestamped before the deadline but processed after the result
	// must never mutate the score, even if it was delayed waiting for the lock.
	shoot(p, 19, 59*time.Second)
	r.update(p, message{Type: "report", Match: g.Match, Bird: ptr(18), X: ptr(1.0), Z: ptr(1.0)}, g.end.Add(-time.Millisecond))
	if len(g.intel[0]) != 0 {
		t.Fatal("report accepted after final whistle")
	}
	if len(g.Teams[0]) != 1 || len(g.Teams[1]) != 2 || g.Teams[0][0].Name != blue.Name || g.Remaining != 0 || g.Phase != "finished" {
		t.Fatalf("wrong finish %+v", g.Teams)
	}
	r.leave(blue)
	replacement := enter(t, r, "甲", 0)
	r.broadcast(now.Add(61 * time.Second))
	if replacement.ID != blue.ID || len(g.Results) != 3 || g.Results[0].Join == replacement.joined || g.Results[0].Kinds != 1 || g.Results[0].First != 1 {
		t.Fatal("slot reuse changed final standings")
	}
	r.leave(replacement)
	if r.race != g || g.Teams[0][0].Name != "甲" {
		t.Fatal("score lost on exit")
	}
	if r.update(red, message{Type: "start", Seconds: 600}, now.Add(61*time.Second)) != "" || len(r.race.Teams[1]) != 0 || r.race.Remaining != 600 {
		t.Fatal("new round failure")
	}
	r.leave(red)
	r.leave(p)
	if r.race != nil {
		t.Fatal("orphan race in empty room")
	}
}

func TestOrigin(t *testing.T) {
	t.Setenv("FEATHER_TRAIL_HOSTS", "")
	request := httptest.NewRequest("GET", "/live", nil)
	request.Host = "birds.example.org:8443"
	request.Header.Set("Origin", "https://"+request.Host)
	if checkOrigin(request, false) {
		t.Fatal("unexpected access with no configured host")
	}
	t.Setenv("FEATHER_TRAIL_HOSTS", "192.0.2.1:8443, birds.example.org:8443")
	for _, tc := range []struct {
		host, origin string
		dev, want    bool
	}{
		{"192.0.2.1:8443", "https://192.0.2.1:8443", false, true},
		{"birds.example.org:8443", "https://birds.example.org:8443", false, true},
		{"other.example.org:8443", "https://other.example.org:8443", false, false},
		{"birds.example.org:8443", "https://192.0.2.1:8443", false, false},
		{"birds.example.org:8443", "http://birds.example.org:8443", false, false},
		{"birds.example.org:8443", "", false, false},
		{"127.0.0.1:1357", "http://127.0.0.1:1357", false, false},
		{"127.0.0.1:1357", "http://127.0.0.1:1357", true, true},
		{"localhost:1357", "http://localhost:1357", true, true},
		{"example.com:1357", "http://example.com:1357", true, false},
	} {
		req := httptest.NewRequest("GET", "/live", nil)
		req.Host = tc.host
		req.Header.Set("Origin", tc.origin)
		if checkOrigin(req, tc.dev) != tc.want {
			t.Errorf("wrong policy %+v", tc)
		}
	}
}

func TestWebSocket(t *testing.T) {
	r := newRoom()
	srv := httptest.NewServer(r.handler("../web"))
	defer srv.Close()
	stop := make(chan struct{})
	go r.run(stop)
	defer close(stop)
	endpoint := "ws" + strings.TrimPrefix(srv.URL, "http") + "/live"
	dial := func(name, expected string) *websocket.Conn {
		t.Helper()
		ws, _, err := websocket.DefaultDialer.Dial(endpoint, http.Header{"Origin": {srv.URL}})
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { ws.Close() })
		ws.SetReadDeadline(time.Now().Add(4 * time.Second))
		if err := ws.WriteJSON(joining(name, -1)); err != nil {
			t.Fatal(err)
		}
		var reply struct {
			Type, Code string
			ID         int
		}
		if err := ws.ReadJSON(&reply); err != nil {
			t.Fatal(err)
		}
		if expected != "" {
			if reply.Type != "error" || reply.Code != expected {
				t.Fatalf("got %+v expected %q", reply, expected)
			}
		} else if reply.Type != "welcome" || reply.ID < 1 || reply.ID > capacity {
			t.Fatal(reply)
		}
		return ws
	}
	count := func(want int) {
		t.Helper()
		deadline := time.Now().Add(2 * time.Second)
		for {
			resp, err := http.Get(srv.URL + "/live/status")
			if err != nil {
				t.Fatal(err)
			}
			var status struct{ Count, Capacity int }
			err = json.NewDecoder(resp.Body).Decode(&status)
			resp.Body.Close()
			if err != nil || status.Capacity != capacity {
				t.Fatalf("invalid status %+v %v", status, err)
			}
			if status.Count == want {
				return
			}
			if time.Now().After(deadline) {
				t.Fatalf("count %d != %d", status.Count, want)
			}
			time.Sleep(10 * time.Millisecond)
		}
	}
	count(0)
	first := dial("鹭A", "")
	dial("鹭a", "taken")
	dial("  ", "name")
	second := dial("乙", "")
	for i := 0; i < capacity-2; i++ {
		dial(fmt.Sprintf("玩家%d", i), "")
	}
	dial("第七人", "full")
	count(capacity)
	pose := map[string]any{"type": "pose", "x": -2.1, "z": 5.6, "yaw": 1.09, "pitch": -.3, "lift": 1, "white": true, "long": true, "skin": "mist"}
	if err := first.WriteJSON(pose); err != nil {
		t.Fatal(err)
	}
	for {
		var s state
		if err := second.ReadJSON(&s); err != nil {
			t.Fatal(err)
		}
		if len(s.Players) == capacity && s.Players[0].X == -2.1 && s.Players[0].Skin == "mist" && s.Players[0].Lift == 1 {
			break
		}
	}
	first.Close()
	count(capacity - 1)
	next := dial("鹭A", "")
	count(capacity)
	next.WriteJSON(message{Type: "leave"})
	count(capacity - 1)
	oversized := dial("大包", "")
	oversized.WriteMessage(websocket.TextMessage, []byte(strings.Repeat("x", maxPacket+1)))
	count(capacity - 1)
	noisy := dial("限流", "")
	for i := 0; i < 70; i++ {
		if noisy.WriteJSON(pose) != nil {
			break
		}
	}
	count(capacity - 1)
}
