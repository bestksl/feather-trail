// One live room per process. Optional SQLite stores account summaries, never photos.
package main

import (
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"log"
	"math"
	"net"
	"net/http"
	"os"
	"regexp"
	"strings"
	"sync"
	"time"

	"github.com/gorilla/websocket"
)

const (
	capacity  = 6
	teamSize  = capacity / 2
	beat      = 5 * time.Second
	writeWait = 2 * time.Second
	maxPacket = 512
	parkLimit = 64 // metres, shared with Shushan.walkable and the field map
)

var (
	spawns      = [capacity][2]float64{{0, 16}, {1.8, 12.5}, {-1.8, 12.5}, {-4.4, 10.4}, {4.4, 10.4}, {-1.7, 8}}
	namePattern = regexp.MustCompile(`^[A-Za-z0-9_\x{4e00}-\x{9fff}-]{1,10}$`)
	skins       = map[string]bool{"pine": true, "dune": true, "lake": true, "ember": true, "mist": true, "night": true, "polar": true, "puffer": true, "plush": true}
)

type player struct {
	Kind     string  `json:"kind,omitempty"`
	Driver   int     `json:"driver,omitempty"`
	Seat     *int    `json:"seat,omitempty"` // driver seat 0 must appear on the wire
	First    int     `json:"first,omitempty"`
	Assists  int     `json:"assists,omitempty"`
	Logs     int     `json:"logs,omitempty"`
	Crouched bool    `json:"crouched,omitempty"`
	Kinds    int     `json:"kinds,omitempty"`
	ID       int     `json:"id"`
	Name     string  `json:"name"`
	Team     int     `json:"team"`
	X        float64 `json:"x"`
	Z        float64 `json:"z"`
	Yaw      float64 `json:"yaw"`
	Pitch    float64 `json:"pitch"`
	Lift     float64 `json:"lift"`
	White    bool    `json:"white"`
	Long     bool    `json:"long"`
	Rig      uint16  `json:"rig,omitempty"`
	Wrap     uint8   `json:"wrap,omitempty"`
	Skin     string  `json:"skin"`
}

type message struct {
	Build      string `json:"build"`
	webVersion string
	Kind       string `json:"kind"`
	Driver     int    `json:"driver"`
	Crouched   bool   `json:"crouched"`
	Match      string `json:"match"`
	UID        int64  `json:"uid"`
	who        *accountUser
	Type       string   `json:"type"`
	Name       string   `json:"name"`
	Team       *int     `json:"team"`
	Skin       string   `json:"skin"`
	X          *float64 `json:"x"`
	Z          *float64 `json:"z"`
	Yaw        *float64 `json:"yaw"`
	Pitch      *float64 `json:"pitch"`
	Lift       *float64 `json:"lift"`
	White      bool     `json:"white"`
	Long       bool     `json:"long"`
	Rig        uint16   `json:"rig,omitempty"`
	Wrap       uint8    `json:"wrap,omitempty"`
	Seconds    int      `json:"seconds"`
	Bird       *int     `json:"bird"`
}

type entry struct {
	ID   int    `json:"id"`
	Name string `json:"name"`
}

// The podium belongs to the completed match, never to whoever later
// occupies a slot. Join is a room-local connection serial, not an account ID.
type finisher struct {
	Join    uint64 `json:"join"`
	ID      int    `json:"id"`
	Name    string `json:"name"`
	Team    int    `json:"team"`
	Kinds   int    `json:"kinds"`
	First   int    `json:"first"`
	Assists int    `json:"assists"`
	Logs    int    `json:"logs"`
}

type race struct {
	Results   []finisher `json:"results,omitempty"`
	intel     [2]map[int]*sighting
	seats     map[int64]returnSeat
	Match     string     `json:"match"`
	Phase     string     `json:"phase"`
	Seconds   int        `json:"seconds"`
	Remaining int        `json:"remaining"`
	Teams     [2][]entry `json:"teams"`
	end       time.Time
	seen      [2][speciesCount]bool
}

type state struct {
	Intel      map[int]*sighting `json:"intel,omitempty"`
	Departures map[int]float64   `json:"departures,omitempty"`
	Ticks      int64             `json:"roomTicks"`
	Type       string            `json:"type"`
	Leader     int               `json:"leader"`
	Players    []player          `json:"players"`
	Race       *race             `json:"race"`
}

type member struct {
	webVersion  string
	lastDrive   time.Time
	driveCredit float64
	identity    uint64
	lastReport  time.Time
	who         *accountUser
	personal    [speciesCount]bool
	player
	joined   uint64
	lastShot time.Time
	frames   chan []byte
	notices  chan string
}

type room struct {
	web        webRelease
	departures map[int]float64
	origin     time.Time
	accounts   *accounts
	cloud      CloudConfig
	mu         sync.Mutex
	members    [capacity]*member
	serial     uint64
	race       *race
	dirty      bool
	sockets    chan struct{} // bound incomplete handshakes too
}

func newRoom() *room { return &room{origin: time.Now(), sockets: make(chan struct{}, 32)} }

// All room transitions share one lock. Network I/O never holds it.
func (r *room) sides() (counts [2]int, leader int) {
	var first *member
	for _, p := range r.members {
		if p == nil {
			continue
		}
		counts[p.Team]++
		if first == nil || p.joined < first.joined {
			first = p
		}
	}
	if first != nil {
		leader = first.ID
	}
	return
}

var reasons = map[string]string{
	"update":    refreshMessage,
	"name":      "ID 限 1 至 10 个字，可用汉字、英文字母、数字、下划线和短横线。",
	"taken":     "这个 ID 已有人在用，请换一个。",
	"team":      "这支队伍已满，请换队或自动分队。",
	"full":      "房间已满 6 人，请稍后再试。",
	"invalid":   "入房信息有误，请重试。",
	"session":   "登录状态已变化，请刷新页面。",
	"duplicate": "这个账号已经在房间里了。",
	"busy":      "连接繁忙，请稍后再试。",
}

func (r *room) join(m message) (*member, string) {
	if m.Type != "join" || m.Team == nil || *m.Team < -1 || *m.Team > 1 {
		return nil, "invalid"
	}
	if !namePattern.MatchString(m.Name) {
		return nil, "name"
	}
	if m.Skin == "" {
		m.Skin = "pine"
	}
	// Optional appearance code: four 2-bit classes, plus one. Zero denotes
	// clients which only send the original white/long silhouette.
	if !skins[m.Skin] || m.Rig > 256 || m.Wrap > 3 {
		return nil, "invalid"
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	counts, _ := r.sides()
	if counts[0]+counts[1] == 0 {
		r.origin = time.Now()
	}
	if counts[0]+counts[1] >= capacity {
		return nil, "full"
	}
	for _, p := range r.members {
		if p != nil && p.who != nil && m.who != nil && p.who.ID == m.who.ID {
			return nil, "duplicate"
		}
		if p != nil && strings.EqualFold(p.Name, m.Name) {
			return nil, "taken"
		}
	}
	var saved returnSeat
	if game := r.race; game != nil && game.Phase == "running" && m.who != nil {
		saved = game.seats[m.who.ID]
	}
	side := *m.Team
	if saved.identity != 0 {
		side = saved.side
	}
	if side == -1 {
		side = 0
		if counts[0] > counts[1] {
			side = 1
		}
	}
	if counts[side] >= teamSize {
		return nil, "team"
	}
	for i, other := range r.members {
		if other != nil {
			continue
		}
		r.serial++
		p := &member{
			player: player{ID: i + 1, Name: m.Name, Team: side, X: spawns[i][0], Z: spawns[i][1], Pitch: -.012,
				Skin: m.Skin, White: m.White, Long: m.Long, Rig: m.Rig, Wrap: m.Wrap},
			who: m.who, webVersion: m.webVersion, joined: r.serial, frames: make(chan []byte, 1), notices: make(chan string, 2),
		}
		p.identity = p.joined
		if saved.identity != 0 {
			p.Kinds, p.First, p.Assists, p.Logs = saved.kinds, saved.leads, saved.assists, saved.logs
			p.identity, p.personal, p.lastShot = saved.identity, saved.personal, saved.lastShot
			p.X, p.Z, p.Yaw, p.Pitch = saved.x, saved.z, saved.yaw, saved.pitch
			delete(r.race.seats, m.who.ID)
		}
		r.members[i] = p
		r.dirty = true
		return p, ""
	}
	return nil, "full"
}

func (r *room) leave(p *member) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.members[p.ID-1] != p {
		return
	}
	r.dismount(p)
	r.race.saveSeat(p)
	r.members[p.ID-1] = nil
	r.dirty = true
	if _, leader := r.sides(); leader == 0 {
		r.race = nil
		r.departures = nil
	}
}

func bounded(n *float64, max float64) bool { return n != nil && math.Abs(*n) <= max }

// The practice board only covers the Shushan summer roster. These checks
// reject stale and impossible reports, but the client still simulates its birds.
// The canopy flock follows the room clock independently. Never send
// its white-eye through the shared branch departure table.
func resident(b int) bool { return b >= 0 && b < 30 && b != 3 && summerBird(b) }

func summerBird(b int) bool {
	switch b {
	case 0, 1, 3, 10, 11, 18, 19, 21, 22, 23,
		139, 142, 144, 147, 164, 165, 166, 168, 178, 183, 190, 194, 197, 204, 210, 224, 227,
		238, 243, 245, 246, 249, 252, 264, 282, 283, 292, 293, 295, 301, 343, 345, 350, 352:
		return true
	}
	return false
}

func (r *room) update(p *member, m message, now time.Time) string {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.members[p.ID-1] != p {
		return ""
	}
	if p.Driver != 0 {
		switch m.Type {
		case "shot", "report", "claim", "launch":
			return "请先下车，再拍鸟或处理鸟讯。"
		}
	}
	switch m.Type {
	case "drive", "ride":
		return r.board(p, m, now)
	case "walk":
		r.dismount(p)
	case "report", "claim":
		return r.scout(p, m, now)
	case "launch":
		if m.Bird == nil || !resident(*m.Bird) {
			return ""
		}
		tick := now.Sub(r.origin).Seconds()
		if last, ok := r.departures[*m.Bird]; ok && tick-last < 5 {
			return ""
		}
		if r.departures == nil {
			r.departures = map[int]float64{}
		}
		r.departures[*m.Bird] = tick
		r.dirty = true
	case "pose":
		if !bounded(m.X, parkLimit) || !bounded(m.Z, parkLimit) || !bounded(m.Yaw, 3.142) || !bounded(m.Pitch, 1.571) ||
			!bounded(m.Lift, 1) || *m.Lift < 0 {
			return ""
		}
		// Match Shushan.walkable at the waterline, allowing mm-rounded poses.
		bank := 15.5 + 1.12*math.Sin(*m.Z*.21) + .67*math.Cos(*m.Z*.34)
		if *m.X > bank-.598 {
			return ""
		}
		if m.Skin == "" {
			m.Skin = p.Skin
		}
		if !skins[m.Skin] || m.Rig > 256 || m.Wrap > 3 {
			return ""
		}
		next := p.player
		if p.Driver == 0 {
			next.Crouched, next.Lift = m.Crouched, *m.Lift
		}
		// A rider can change their own outfit, never move the vehicle.
		if p.Driver == 0 || p.Driver == p.ID {
			if p.Driver != 0 && !p.canDrive(*m.X, *m.Z, now) {
				return ""
			}
			next.X, next.Z, next.Yaw, next.Pitch = *m.X, *m.Z, *m.Yaw, *m.Pitch
		}
		next.White, next.Long, next.Skin, next.Rig, next.Wrap = m.White, m.Long, m.Skin, m.Rig, m.Wrap
		if next != p.player {
			p.player = next
			if p.Driver == p.ID {
				r.movePassengers(p)
			}
			r.dirty = true
		}
	case "start":
		if r.web.outdated(p.webVersion) {
			return refreshMessage
		}
		counts, leader := r.sides()
		if leader != p.ID {
			return "请等房主开赛。"
		}
		if counts[0] == 0 || counts[1] == 0 {
			return "红蓝两队各有至少 1 人就能开赛。"
		}
		if r.race != nil && r.race.Phase == "running" {
			return "本局还在进行。"
		}
		if m.Seconds != 60 && m.Seconds != 180 && m.Seconds != 600 {
			return "请选择 1、3 或 10 分钟。"
		}
		for _, a := range r.members {
			if a != nil {
				a.Kinds, a.First, a.Assists, a.Logs = 0, 0, 0, 0
				a.personal = [speciesCount]bool{}
				a.lastShot = time.Time{}
			}
		}
		r.race = &race{
			Match: fmt.Sprint(now.UnixNano()),
			Phase: "running", Seconds: m.Seconds, Remaining: m.Seconds,
			Teams: [2][]entry{{}, {}}, end: now.Add(time.Duration(m.Seconds) * time.Second),
		}
		r.dirty = true
	case "shot":
		b, game := m.Bird, r.race
		if game == nil || game.Phase != "running" || !now.Before(game.end) || b == nil || *b < 0 || *b >= len(game.seen[0]) ||
			p.personal[*b] || now.Sub(p.lastShot) < 300*time.Millisecond {
			return ""
		}
		if m.Match != game.Match && (r.accounts != nil || m.Match != "") {
			return ""
		}
		if !summerBird(*b) {
			return "本场只计大蜀山盛夏名录，访客可收入个人图鉴。"
		}
		p.lastShot = now
		p.personal[*b] = true
		p.Kinds++
		if !game.seen[p.Team][*b] {
			game.seen[p.Team][*b] = true
			r.convert(p, *b, now)
			game.Teams[p.Team] = append(game.Teams[p.Team], entry{ID: *b, Name: p.Name})
		}
		r.dirty = true
		if p.who != nil && r.accounts != nil {
			// Keep the room responsive during I/O. The socket reader processes
			// one shot at a time; the database deduplicates reboots/rejoins.
			id, user, bird, team := game.Match, p.who, *b, p.Team
			r.mu.Unlock()
			err := r.accounts.record(user, id, bird, team)
			r.mu.Lock()
			if err != nil {
				return "本局已计入，个人榜写入失败，请检查登录状态。"
			}
		}
	}
	return ""
}

// The clock is authoritative. Each writer keeps only the latest unsent frame,
// so a slow phone cannot delay the other seven or accumulate a backlog.
func (r *room) broadcast(now time.Time) {
	var final *matchSummary
	r.mu.Lock()
	defer func() {
		r.mu.Unlock()
		if final != nil {
			if err := r.accounts.finishMatch(*final); err != nil {
				log.Printf("saving match summary: %v", err)
			}
		}
	}()
	if game := r.race; game != nil && game.Phase == "running" {
		remaining := max(0, min(game.Seconds, int(math.Ceil(game.end.Sub(now).Seconds()))))
		if remaining != game.Remaining {
			game.Remaining = remaining
			if remaining == 0 {
				game.Phase = "finished"
				for _, p := range r.members {
					if p != nil {
						game.Results = append(game.Results, finisher{p.joined, p.ID, p.Name, p.Team, p.Kinds, p.First, p.Assists, p.Logs})
					}
				}
				game.intel = [2]map[int]*sighting{}
				if r.accounts != nil {
					final = &matchSummary{Match: game.Match, Ended: game.end, Seconds: game.Seconds, Blue: len(game.Teams[0]), Red: len(game.Teams[1])}
					for _, p := range r.members {
						if p != nil && p.who != nil {
							final.Players = append(final.Players, matchParticipant{Who: p.who, Team: p.Team})
						}
					}
				}
			}
			r.dirty = true
		}
	}
	if !r.dirty {
		return
	}
	r.dirty = false
	_, leader := r.sides()
	if leader == 0 {
		return
	}
	snapshot := state{Departures: r.departures, Ticks: max(int64(0), now.Sub(r.origin).Milliseconds()), Type: "state", Leader: leader, Race: r.race}
	for _, p := range r.members {
		if p != nil {
			snapshot.Players = append(snapshot.Players, p.player)
		}
	}
	var frames [2][]byte
	for team := range frames {
		if r.race != nil {
			snapshot.Intel = r.race.intel[team]
			for id, v := range snapshot.Intel {
				if v.Until <= now.Sub(r.origin).Seconds() {
					delete(snapshot.Intel, id)
				}
			}
		}
		data, err := json.Marshal(snapshot)
		if err != nil {
			return
		}
		frames[team] = data
	}
	for _, p := range r.members {
		if p == nil {
			continue
		}
		select {
		case <-p.frames:
		default:
		}
		// This is the only producer and the channel has one free slot.
		p.frames <- frames[p.Team]
	}
}

func (r *room) run(stop <-chan struct{}) {
	t := time.NewTicker(100 * time.Millisecond)
	defer t.Stop()
	for {
		select {
		case <-stop:
			return
		case now := <-t.C:
			r.broadcast(now)
		}
	}
}

func (r *room) status(w http.ResponseWriter, _ *http.Request) {
	r.mu.Lock()
	counts, _ := r.sides()
	r.mu.Unlock()
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	json.NewEncoder(w).Encode(map[string]int{"capacity": capacity, "count": counts[0] + counts[1]})
}

func checkOrigin(req *http.Request, local bool) bool {
	values := req.Header.Values("Origin")
	if len(values) != 1 {
		return false
	}
	host := req.Host
	if local {
		h, _, err := net.SplitHostPort(host)
		return err == nil && (h == "127.0.0.1" || h == "localhost") && values[0] == "http://"+host
	}
	// Deny remote access until a host is configured.
	if host == "" || values[0] != "https://"+host {
		return false
	}
	for _, allowed := range strings.Split(os.Getenv("FEATHER_TRAIL_HOSTS"), ",") {
		if host == strings.TrimSpace(allowed) {
			return true
		}
	}
	return false
}

func writeJSON(ws *websocket.Conn, v any) error {
	ws.SetWriteDeadline(time.Now().Add(writeWait))
	return ws.WriteJSON(v)
}

func reject(ws *websocket.Conn, code string) {
	writeJSON(ws, map[string]string{"type": "error", "code": code, "message": reasons[code]})
	ws.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(4000, code), time.Now().Add(writeWait))
}

func (r *room) pump(ws *websocket.Conn, p *member, stop <-chan struct{}) {
	notified := ""
	idleBeats := 0
	ping := time.NewTicker(beat)
	defer ping.Stop()
	defer ws.Close()
	for {
		select {
		case <-stop:
			return
		case body := <-p.frames:
			ws.SetWriteDeadline(time.Now().Add(writeWait))
			if ws.WriteMessage(websocket.TextMessage, body) != nil {
				return
			}
		case msg := <-p.notices:
			if writeJSON(ws, map[string]string{"type": "notice", "message": msg}) != nil {
				return
			}
		case <-ping.C:
			current := r.web.build()
			if current == "" || p.webVersion == "" || current == p.webVersion {
				notified = ""
			} else {
				r.mu.Lock()
				running := r.race != nil && r.race.Phase == "running"
				r.mu.Unlock()
				if current != notified {
					text := "游戏已更新，请刷新页面继续。"
					if running {
						text = "游戏已更新，赛后请刷新页面。"
					}
					if writeJSON(ws, map[string]string{"type": "notice", "code": "update", "message": text}) != nil {
						return
					}
					notified = current
					idleBeats = 0
				} else if running {
					idleBeats = 0
				} else if p.webVersion == "legacy" {
					// Two idle heartbeats after warning. Leave matches and saves alone.
					idleBeats++
					if idleBeats >= 2 && r.web.build() == current {
						reject(ws, "update")
						return
					}
				}
			}
			if ws.WriteControl(websocket.PingMessage, nil, time.Now().Add(writeWait)) != nil {
				return
			}
		}
	}
}

func receive(ws *websocket.Conn) (m message, err error) {
	kind, data, err := ws.ReadMessage()
	if err != nil {
		return m, err
	}
	if kind != websocket.TextMessage {
		return m, errors.New("text required")
	}
	err = json.Unmarshal(data, &m)
	return
}

func (r *room) serve(w http.ResponseWriter, req *http.Request, u *websocket.Upgrader) {
	select {
	case r.sockets <- struct{}{}:
		defer func() { <-r.sockets }()
	default:
		http.Error(w, "busy", http.StatusServiceUnavailable)
		return
	}
	ws, err := u.Upgrade(w, req, nil)
	if err != nil {
		return
	}
	defer ws.Close()
	ws.SetReadLimit(maxPacket)
	// Control packets are processed by the same reader as data messages.
	credits, last := 30.0, time.Now()
	charge := func() error {
		now := time.Now()
		credits = min(30, credits+now.Sub(last).Seconds()*24) - 1
		last = now
		if credits < 0 {
			ws.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(4008, "rate"), now.Add(writeWait))
			return errors.New("rate exceeded")
		}

		return nil
	}
	pong := ws.PingHandler()
	ws.SetPingHandler(func(data string) error {
		if err := charge(); err != nil {
			return err
		}
		return pong(data)
	})
	ws.SetPongHandler(func(string) error { return charge() })
	ws.SetReadDeadline(time.Now().Add(5 * time.Second))
	m, err := receive(ws)
	if err != nil {
		reject(ws, "invalid")
		return
	}
	m.webVersion = roomVersion(req, m.Build)
	// Pre-watcher phones can hide a rejected join dialog behind fullscreen.
	// Let those clients see the in-world notice before asking them to leave.
	if m.Build != "" && r.web.outdated(m.webVersion) {
		reject(ws, "update")
		return
	}
	if r.accounts != nil {
		m.who = r.accounts.user(req)
		if m.who != nil {
			if m.UID != m.who.ID {
				reject(ws, "session")
				return
			}
			m.Name = m.who.Name
		} else if m.UID != 0 {
			reject(ws, "session")
			return
		}
	}
	p, code := r.join(m)
	if code != "" {
		reject(ws, code)
		return
	}
	defer r.leave(p)
	if writeJSON(ws, map[string]any{"type": "welcome", "join": p.joined, "roomTicks": time.Since(r.origin).Milliseconds(), "name": p.Name, "id": p.ID, "team": p.Team, "x": p.X, "z": p.Z, "yaw": p.Yaw, "pitch": p.Pitch}) != nil {
		return
	}
	stop := make(chan struct{})
	defer close(stop)
	go r.pump(ws, p, stop)
	ws.SetPongHandler(func(string) error {
		if err := charge(); err != nil {
			return err
		}
		return ws.SetReadDeadline(time.Now().Add(3 * beat))
	})
	ws.SetReadDeadline(time.Now().Add(3 * beat))
	for {
		next, err := receive(ws)
		if err != nil || next.Type == "leave" {
			return
		}
		if charge() != nil {
			return
		}
		if note := r.update(p, next, time.Now()); note != "" {
			select {
			case p.notices <- note:
			default:
			}
		}
	}
}

func (r *room) handler(static string) http.Handler {
	mux := http.NewServeMux()
	if r.accounts != nil {
		r.accounts.routes(mux, static != "")
	} else {
		mux.HandleFunc("GET /api/me", func(w http.ResponseWriter, _ *http.Request) {
			w.Header().Set("Content-Type", "application/json; charset=utf-8")
			w.Header().Set("Cache-Control", "no-store")
			json.NewEncoder(w).Encode(map[string]bool{"enabled": false})
		})
	}
	u := &websocket.Upgrader{
		HandshakeTimeout: 3 * time.Second, ReadBufferSize: 1024, WriteBufferSize: 4096,
		CheckOrigin: func(req *http.Request) bool { return checkOrigin(req, static != "") },
	}
	mux.HandleFunc("GET /live", func(w http.ResponseWriter, q *http.Request) { r.serve(w, q, u) })
	mux.HandleFunc("GET /live/status", r.status)
	if static != "" {
		files := http.FileServer(http.Dir(static))
		allowed := regexp.MustCompile(`^/(?:index\.html|[\w-]+\.(?:css|js)|assets/[\w-]+\.(?:webp|m4a|gs))?$`)
		mux.HandleFunc("GET /", func(w http.ResponseWriter, q *http.Request) {
			if !allowed.MatchString(q.URL.Path) || (r.accounts != nil && !r.accounts.safeStaticFile(static, q.URL.Path)) {
				http.NotFound(w, q)
				return
			}
			w.Header().Set("Cache-Control", "no-cache")
			files.ServeHTTP(w, q)
		})
	}
	cloud := newCloudAPI(r.accounts, r.cloud, static != "")
	return http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
		if req.URL.Path == cloudPrefix || strings.HasPrefix(req.URL.Path, cloudPrefix+"/") {
			cloud.ServeHTTP(w, req)
			return
		}
		if r.web.requireRefresh(w, req) {
			return
		}
		mux.ServeHTTP(w, req)
	})
}

func main() {
	address := flag.String("listen", "127.0.0.1:18769", "IPv4 loopback host:port")
	static := flag.String("static", "", "web directory for local tests only")
	database := flag.String("db", "", "path to a private SQLite file for optional player accounts")
	manifest := flag.String("web-version", os.Getenv("FEATHER_TRAIL_WEB_VERSION"), "published Web version.json via the active release symlink")
	flag.Parse()
	if host, _, err := net.SplitHostPort(*address); err != nil || host != "127.0.0.1" {
		log.Fatal("only 127.0.0.1 allowed")
	}
	if err := checkAccountLocation(*static, *database); err != nil {
		log.Fatal(err)
	}
	ln, err := net.Listen("tcp4", *address)
	if err != nil {
		log.Fatal(err)
	}
	r := newRoom()
	if *database != "" {
		r.cloud, err = LoadCloudConfigFromEnv()
		if err != nil {
			log.Print("invalid cloud save configuration; cloud save disabled")
			r.cloud = CloudConfig{}
		}
		r.accounts, err = openServerAccounts(*database, r.cloud.Enabled)
		if err != nil {
			log.Fatal(err)
		}
		defer r.accounts.Close()
	}
	stop := make(chan struct{})
	defer close(stop)
	if *manifest != "" {
		r.web.load(*manifest)
		if r.web.build() == "" {
			log.Print("web version manifest invalid, checks paused until available")
		}
		go r.web.watch(*manifest, stop)
	}
	go r.run(stop)
	server := &http.Server{Handler: r.handler(*static), ReadHeaderTimeout: 4 * time.Second, IdleTimeout: 25 * time.Second, MaxHeaderBytes: 8192}
	fmt.Printf("http://%s\n", ln.Addr())
	if err := server.Serve(ln); err != nil && err != http.ErrServerClosed {
		log.Fatal(err)
	}
}
