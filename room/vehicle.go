package main

import (
	"math"
	"time"
)

// The driver is the vehicle's anchor. We can derive all occupancy from the
// existing room slots, so a car never consumes a player or outlives one.
var seatsByKind = map[string]int{"bike": 2, "trike": 3, "jeep": 4}

// All vehicle transitions run under the same lock as movement and admission.
func (r *room) board(p *member, m message, now time.Time) string {
	if p.Driver != 0 {
		if (m.Type == "drive" && p.Driver == p.ID && m.Kind == p.Kind) ||
			(m.Type == "ride" && m.Driver == p.Driver && p.Driver != p.ID) {
			return ""
		}
		return "请先下车再换乘。"
	}
	driver, seat, kind := p, 0, m.Kind
	if m.Type == "drive" {
		if seatsByKind[kind] == 0 {
			return "请选择电瓶车、三蹦子或越野车。"
		}
		// Cover a pose still in flight when the player opened the garage.
		p.lastDrive, p.driveCredit = now, 3
	} else {
		if m.Driver < 1 || m.Driver > capacity {
			return "没有找到这辆车。"
		}
		driver = r.members[m.Driver-1]
		if driver == nil || driver.Driver != m.Driver || driver.Team != p.Team {
			return "只能搭乘队友正在驾驶的车。"
		}
		if math.Hypot(driver.X-p.X, driver.Z-p.Z) >= 8 {
			return "请靠近队友的车，在 8 米内上车。"
		}
		kind = driver.Kind
		var occupied [4]bool // the jeep still has four physical seats
		for _, q := range r.members {
			if q != nil && q.Driver == driver.ID {
				occupied[*q.Seat] = true
			}
		}
		for seat = 1; seat < seatsByKind[kind] && occupied[seat]; seat++ {
		}
		if seat >= seatsByKind[kind] {
			return "这辆车已经坐满了。"
		}
		p.follow(driver)
	}
	p.Kind, p.Driver, p.Seat = kind, driver.ID, &seat
	p.Crouched, p.Lift = false, 0
	r.dirty = true
	return ""
}

func (p *member) follow(driver *member) {
	p.X, p.Z, p.Yaw, p.Pitch = driver.X, driver.Z, driver.Yaw, driver.Pitch
}

func (r *room) movePassengers(driver *member) {
	for _, p := range r.members {
		if p != nil && p != driver && p.Driver == driver.ID {
			p.follow(driver)
		}
	}
}

func (r *room) dismount(p *member) {
	if p.Driver == 0 {
		return
	}
	// Clear the complete crew before a departing driver's slot can be reused.
	// A passenger disembarking leaves all the other seats unchanged.
	for _, q := range r.members {
		if q != nil && (q == p || q.Driver == p.ID) {
			q.Kind, q.Driver, q.Seat = "", 0, nil
		}
	}
	r.dirty = true
}

// The fastest vehicle moves 11 m/s. Allow a little timing slack for the
// 10 Hz, mm-rounded pose stream, including up to two seconds of packet jitter.
// Walking is separate because the existing map allows fast travel on foot.
func (p *member) canDrive(x, z float64, now time.Time) bool {
	const speed = 12
	distance := math.Hypot(x-p.X, z-p.Z)
	available := min(2*speed, p.driveCredit+max(0, now.Sub(p.lastDrive).Seconds())*speed)
	if distance > available {
		return false
	}
	p.driveCredit, p.lastDrive = available-distance, now
	return true
}
