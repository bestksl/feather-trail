package main

import (
	"encoding/json"
	"fmt"
	"sync"
	"testing"
	"time"
)

func vehiclePose(x, z float64) message {
	return message{Type: "pose", X: &x, Z: &z, Yaw: ptr(-1.2), Pitch: ptr(.3), Lift: ptr(1.), Crouched: true}
}

func TestVehicleSeats(t *testing.T) {
	for kind, capacity := range map[string]int{"bike": 2, "trike": 3, "jeep": 4} {
		t.Run(kind, func(t *testing.T) {
			r := newRoom()
			now := time.Now()
			driver := enter(t, r, "阿林", 0)
			riders := []*member{enter(t, r, "甲", 0), enter(t, r, "乙", 0), enter(t, r, "丙", 0)}
			for i := 0; i < 4; i++ {
				enter(t, r, fmt.Sprintf("红%d", i), 1)
			}
			r.update(driver, message{Type: "drive", Kind: kind}, now)
			var wg sync.WaitGroup
			for _, rider := range riders {
				wg.Add(1)
				go func(p *member) {
					defer wg.Done()
					r.update(p, message{Type: "ride", Driver: driver.ID, Kind: "jeep"}, now)
				}(rider)
			}
			wg.Wait()
			if _, code := r.join(joining("第九人", 0)); code != "full" {
				t.Fatal("car changed room capacity")
			}
			r.broadcast(now)
			var state struct{ Players []map[string]any }
			if err := json.Unmarshal(<-driver.frames, &state); err != nil {
				t.Fatal(err)
			}
			if len(state.Players) != 8 {
				t.Fatal("vehicle consumed a player slot")
			}
			occupied := map[float64]bool{}
			for i, p := range state.Players {
				seat, ok := p["seat"].(float64)
				if p["driver"] == nil {
					if ok || p["kind"] != nil {
						t.Fatal("walker advertised a vehicle")
					}
					continue
				}
				if !ok || i >= 4 || (i == 0) != (seat == 0) || p["kind"] != kind || p["driver"] != float64(driver.ID) || occupied[seat] || int(seat) >= capacity {
					t.Fatalf("invalid seat in frame: %+v", p)
				}
				occupied[seat] = true
			}
			if len(occupied) != capacity {
				t.Fatalf("occupied seats %v", occupied)
			}
		})
	}
}

func TestVehicleAccessAndExit(t *testing.T) {
	r := newRoom()
	now := time.Now()
	a, b, c, d := enter(t, r, "甲", 0), enter(t, r, "乙", 0), enter(t, r, "丙", 0), enter(t, r, "丁", 0)
	red := enter(t, r, "红", 1)
	ride := func(driver int) message { return message{Type: "ride", Driver: driver} }
	drive := message{Type: "drive", Kind: "trike"}
	walk := message{Type: "walk"}
	reject := func(p *member, m message) {
		t.Helper()
		before := p.player
		if r.update(p, m, now) == "" || before != p.player {
			t.Fatalf("unexpected acceptance for %+v", m)
		}
	}
	for _, id := range []int{0, -1, 9, 8, a.ID, b.ID} {
		reject(b, ride(id))
	}
	reject(a, message{Type: "drive", Kind: "unknown"})
	r.update(a, drive, now)
	reject(red, ride(a.ID))
	r.update(b, vehiclePose(a.X-8, a.Z), now)
	reject(b, ride(a.ID))
	r.update(b, vehiclePose(a.X-7.999, a.Z), now)
	r.update(b, ride(a.ID), now)
	r.update(b, ride(a.ID), now)
	reject(b, drive)
	reject(c, ride(b.ID))
	r.update(c, ride(a.ID), now)
	reject(d, ride(a.ID))
	if *b.Seat != 1 || *c.Seat != 2 {
		t.Fatal("idempotent ride took another seat")
	}
	r.update(b, walk, now)
	r.update(d, ride(a.ID), now)
	if *d.Seat != 1 || *c.Seat != 2 || b.Seat != nil {
		t.Fatal("passenger exit changed another seat")
	}
	r.update(b, drive, now)
	r.update(a, walk, now)
	if c.Driver != 0 || d.Driver != 0 || a.Kind != "" || b.Driver != b.ID {
		t.Fatal("driver exit affected another vehicle")
	}
	r.update(c, ride(b.ID), now)
	r.update(d, ride(b.ID), now)
	r.leave(c)
	c2 := enter(t, r, "戊", 0)
	if c2.Seat != nil || d.Driver != b.ID {
		t.Fatal("passenger disconnect leaked seat")
	}
	r.leave(b)
	b2 := enter(t, r, "己", 0)
	r.update(b2, drive, now)
	r.leave(b)
	if d.Seat != nil || b2.Driver != b2.ID || b2.ID != b.ID {
		t.Fatal("reused driver slot inherited passengers")
	}
}

func TestVehicleMovementAndRace(t *testing.T) {
	r := newRoom()
	now := time.Now()
	driver, p := enter(t, r, "司机", 0), enter(t, r, "乘客", 0)
	walker := enter(t, r, "路人", 0)
	enter(t, r, "红", 1)
	r.update(driver, message{Type: "start", Seconds: 60}, now)
	r.update(driver, vehiclePose(-62, 63), now)
	r.update(p, vehiclePose(-61, 63), now)
	r.update(driver, message{Type: "drive", Kind: "jeep"}, now)
	r.update(p, message{Type: "ride", Driver: driver.ID}, now)
	if p.Driver != driver.ID || driver.X != -62 || p.X != -62 || p.Z != 63 {
		t.Fatal("expanded park boarding failed")
	}
	r.update(driver, vehiclePose(-40, 62), now.Add(100*time.Millisecond))
	if driver.X != -62 || p.X != -62 {
		t.Fatal("large driving jump accepted")
	}
	for i := 1; i <= 30; i++ {
		dt := time.Duration(i) * 100 * time.Millisecond
		r.update(driver, vehiclePose(-62+float64(i*11)/10, 63), now.Add(dt))
	}
	now = now.Add(3 * time.Second)
	attempt := vehiclePose(1, 4)
	attempt.Yaw = ptr(2.)
	attempt.Skin = "polar"
	r.update(p, attempt, now)
	if driver.X != -29 || p.X != driver.X || p.Z != driver.Z || p.Yaw != driver.Yaw || p.Pitch != driver.Pitch || p.Crouched || driver.Crouched || p.Lift != 0 || driver.Lift != 0 || p.Skin != "polar" || driver.Skin == "polar" {
		t.Fatalf("passenger moved independently or lost appearance %+v %+v", driver.player, p.player)
	}
	for _, pose := range []message{vehiclePose(-64.1, 63), vehiclePose(0, -65), vehiclePose(18, 2)} {
		r.update(walker, pose, now)
		if walker.X == *pose.X {
			t.Fatal("out-of-bounds walker")
		}
	}
	mark := message{Type: "report", Match: r.race.Match, Bird: ptr(18), X: ptr(-62.), Z: ptr(63.)}
	r.update(walker, mark, now)
	for _, rider := range []*member{driver, p} {
		for _, kind := range []string{"claim", "report", "shot", "launch"} {
			m := mark
			m.Type = kind
			if kind == "report" {
				m.Bird = ptr(19)
			}
			if r.update(rider, m, now) == "" {
				t.Fatalf("expected notice for %s", kind)
			}
		}
	}
	if note := r.race.intel[0][18]; note == nil || note.Recorder != "" || r.race.intel[0][19] != nil || len(r.race.Teams[0]) != 0 || len(r.departures) != 0 {
		t.Fatal("rider affected race or expanded report failed")
	}
	r.update(p, message{Type: "walk"}, now)
	r.update(p, message{Type: "shot", Bird: ptr(18), Match: r.race.Match}, now)
	if p.Kinds != 1 || walker.Assists != 1 || driver.Driver != driver.ID || p.X != -29 || p.Z != 63 {
		t.Fatal("could not shoot from last position after dismounting")
	}
}
