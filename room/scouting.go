package main

import "time"

// The room sends each side its own last-known locations. A report is a snapshot,
// never a live tracking feed. The map is small enough to quantise to decimetres.
type sighting struct {
	Bird     int     `json:"bird"`
	Reporter string  `json:"reporter"`
	Recorder string  `json:"recorder,omitempty"`
	X        float64 `json:"x"`
	Z        float64 `json:"z"`
	Until    float64 `json:"until"`
	owner    uint64
	recorder uint64
}

type returnSeat struct {
	side, kinds, leads, assists, logs int
	personal                          [speciesCount]bool
	lastShot                          time.Time
	identity                          uint64
	x, z, yaw, pitch                  float64
}

func (g *race) saveSeat(p *member) {
	if p.who == nil || g == nil || g.Phase != "running" {
		return
	}
	if g.seats == nil {
		g.seats = make(map[int64]returnSeat)
	}
	// Keep reconnect memory bounded even when people repeatedly join/leave.
	if len(g.seats) >= capacity*4 {
		return
	}
	g.seats[p.who.ID] = returnSeat{p.Team, p.Kinds, p.First, p.Assists, p.Logs, p.personal, p.lastShot, p.identity, p.X, p.Z, p.Yaw, p.Pitch}
}

func (r *room) scout(p *member, m message, now time.Time) string {
	g := r.race
	if g == nil || g.Phase != "running" || g.Match != m.Match || !now.Before(g.end) || m.Bird == nil || !resident(*m.Bird) {
		return ""
	}
	id := *m.Bird
	if g.seen[p.Team][id] {
		return "本队已拍到这个鸟种。"
	}
	list := g.intel[p.Team]
	prev := list[id]
	tick := now.Sub(r.origin).Seconds()
	if m.Type == "claim" {
		if prev == nil || prev.Until <= tick {
			return "这条鸟讯已过期。"
		}
		if prev.owner == p.identity || prev.Recorder != "" {
			return ""
		}
		prev.Recorder = p.Name
		prev.recorder = p.identity
	} else {
		if !bounded(m.X, parkLimit) || !bounded(m.Z, parkLimit) || now.Sub(p.lastReport) < time.Second {
			return ""
		}
		if prev != nil && prev.Until > tick {
			return "已有这只鸟的线索。"
		}
		if list == nil {
			list = make(map[int]*sighting)
			g.intel[p.Team] = list
		}
		p.lastReport = now
		list[id] = &sighting{Bird: id, Reporter: p.Name, owner: p.identity, X: *m.X, Z: *m.Z, Until: tick + 25}
	}
	r.dirty = true
	return ""
}

func (r *room) convert(p *member, bird int, now time.Time) {
	p.First++
	notes := r.race.intel[p.Team]
	info := notes[bird]
	if info == nil {
		return
	}
	delete(notes, bird)
	if info.Until <= now.Sub(r.origin).Seconds() {
		return
	}
	// No self-assists. The reporter and recorder must be different players.
	for _, other := range r.members {
		if other == nil || other.Team != p.Team || other == p {
			continue
		}
		if other.identity == info.owner {
			other.Assists++
		}
		if other.identity == info.recorder {
			other.Logs++
		}
	}
}
