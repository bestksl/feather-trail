// One in-memory room per process. Run exactly one instance behind the game proxy.
// No accounts, real-world coordinates, photographs or saved albums are received.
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
	capacity  = 8
	teamSize  = capacity / 2
	beat      = 5 * time.Second
	writeWait = 2 * time.Second
	maxPacket = 512
)

var (
	spawns      = [capacity][2]float64{{0, 16}, {1.8, 12.5}, {-1.8, 12.5}, {-4.4, 10.4}, {4.4, 10.4}, {-1.7, 8}, {1.7, 8}, {0.5, 9.8}}
	namePattern = regexp.MustCompile(`^[A-Za-z0-9_\x{4e00}-\x{9fff}-]{1,10}$`)
	skins       = map[string]bool{"pine": true, "dune": true, "lake": true, "ember": true, "mist": true, "night": true}
)

type player struct {
	ID    int     `json:"id"`
	Name  string  `json:"name"`
	Team  int     `json:"team"`
	X     float64 `json:"x"`
	Z     float64 `json:"z"`
	Yaw   float64 `json:"yaw"`
	Pitch float64 `json:"pitch"`
	Lift  float64 `json:"lift"`
	White bool    `json:"white"`
	Long  bool    `json:"long"`
	Skin  string  `json:"skin"`
}

type message struct {
	Type    string   `json:"type"`
	Name    string   `json:"name"`
	Team    *int     `json:"team"`
	Skin    string   `json:"skin"`
	X       *float64 `json:"x"`
	Z       *float64 `json:"z"`
	Yaw     *float64 `json:"yaw"`
	Pitch   *float64 `json:"pitch"`
	Lift    *float64 `json:"lift"`
	White   bool     `json:"white"`
	Long    bool     `json:"long"`
	Seconds int      `json:"seconds"`
	Bird    *int     `json:"bird"`
}

type entry struct {
	ID   int    `json:"id"`
	Name string `json:"name"`
}

type race struct {
	Phase     string     `json:"phase"`
	Seconds   int        `json:"seconds"`
	Remaining int        `json:"remaining"`
	Teams     [2][]entry `json:"teams"`
	end       time.Time
	seen      [2][360]bool
}

type state struct {
	Type    string   `json:"type"`
	Leader  int      `json:"leader"`
	Players []player `json:"players"`
	Race    *race    `json:"race"`
}

type member struct {
	player
	joined   uint64
	lastShot time.Time
	frames   chan []byte
	notices  chan string
}

type room struct {
	mu      sync.Mutex
	members [capacity]*member
	serial  uint64
	race    *race
	dirty   bool
	sockets chan struct{} // bound incomplete handshakes too
}

func newRoom() *room { return &room{sockets: make(chan struct{}, 32)} }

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
	"name":    "ID 限 1 至 10 个字，可用汉字、英文字母、数字、下划线和短横线。",
	"taken":   "这个 ID 已有人在用，请换一个。",
	"team":    "这支队伍已满，请换队或自动分队。",
	"full":    "房间已满 8 人，请稍后再试。",
	"invalid": "入房信息有误，请重试。",
	"busy":    "连接繁忙，请稍后再试。",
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
	if !skins[m.Skin] {
		return nil, "invalid"
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	counts, _ := r.sides()
	if counts[0]+counts[1] >= capacity {
		return nil, "full"
	}
	for _, p := range r.members {
		if p != nil && strings.EqualFold(p.Name, m.Name) {
			return nil, "taken"
		}
	}
	side := *m.Team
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
			player: player{ID: i + 1, Name: m.Name, Team: side, X: spawns[i][0], Z: spawns[i][1], Pitch: -.012, Skin: m.Skin},
			joined: r.serial, frames: make(chan []byte, 1), notices: make(chan string, 2),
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
	r.members[p.ID-1] = nil
	r.dirty = true
	if _, leader := r.sides(); leader == 0 {
		r.race = nil
	}
}

func bounded(n *float64, max float64) bool { return n != nil && math.Abs(*n) <= max }

func (r *room) update(p *member, m message, now time.Time) string {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.members[p.ID-1] != p {
		return ""
	}
	switch m.Type {
	case "pose":
		if !bounded(m.X, 36) || !bounded(m.Z, 36) || !bounded(m.Yaw, 3.142) || !bounded(m.Pitch, 1.571) ||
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
		if !skins[m.Skin] {
			return ""
		}
		next := p.player
		next.X, next.Z, next.Yaw, next.Pitch, next.Lift = *m.X, *m.Z, *m.Yaw, *m.Pitch, *m.Lift
		next.White, next.Long, next.Skin = m.White, m.Long, m.Skin
		if next != p.player {
			p.player = next
			r.dirty = true
		}
	case "start":
		counts, leader := r.sides()
		if leader != p.ID {
			return "请等房主开赛。"
		}
		if counts[0] == 0 || counts[1] == 0 {
			return "红蓝两队各有至少 1 人就能开赛。"
		}
		if r.race != nil && now.Before(r.race.end) {
			return "本局还在进行。"
		}
		if m.Seconds != 60 && m.Seconds != 180 && m.Seconds != 600 {
			return "请选择 1、3 或 10 分钟。"
		}
		r.race = &race{
			Phase: "running", Seconds: m.Seconds, Remaining: m.Seconds,
			Teams: [2][]entry{{}, {}}, end: now.Add(time.Duration(m.Seconds) * time.Second),
		}
		r.dirty = true
	case "shot":
		b, game := m.Bird, r.race
		if game == nil || !now.Before(game.end) || b == nil || *b < 0 || *b >= len(game.seen[0]) ||
			game.seen[p.Team][*b] || now.Sub(p.lastShot) < 300*time.Millisecond {
			return ""
		}
		p.lastShot = now
		game.seen[p.Team][*b] = true
		game.Teams[p.Team] = append(game.Teams[p.Team], entry{ID: *b, Name: p.Name})
		r.dirty = true
	}
	return ""
}

// The clock is authoritative. Each writer keeps only the latest unsent frame,
// so a slow phone cannot delay the other seven or accumulate a backlog.
func (r *room) broadcast(now time.Time) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if game := r.race; game != nil && game.Phase == "running" {
		remaining := max(0, min(game.Seconds, int(math.Ceil(game.end.Sub(now).Seconds()))))
		if remaining != game.Remaining {
			game.Remaining = remaining
			if remaining == 0 {
				game.Phase = "finished"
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
	snapshot := state{Type: "state", Leader: leader, Race: r.race}
	for _, p := range r.members {
		if p != nil {
			snapshot.Players = append(snapshot.Players, p.player)
		}
	}
	data, err := json.Marshal(snapshot)
	if err != nil {
		return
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
		p.frames <- data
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

func pump(ws *websocket.Conn, p *member, stop <-chan struct{}) {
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
	p, code := r.join(m)
	if code != "" {
		reject(ws, code)
		return
	}
	defer r.leave(p)
	if writeJSON(ws, map[string]any{"type": "welcome", "id": p.ID, "team": p.Team, "x": p.X, "z": p.Z}) != nil {
		return
	}
	stop := make(chan struct{})
	defer close(stop)
	go pump(ws, p, stop)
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
			if !allowed.MatchString(q.URL.Path) {
				http.NotFound(w, q)
				return
			}
			w.Header().Set("Cache-Control", "no-cache")
			files.ServeHTTP(w, q)
		})
	}
	return mux
}

func main() {
	address := flag.String("listen", "127.0.0.1:18769", "IPv4 loopback host:port")
	static := flag.String("static", "", "web directory for local tests only")
	flag.Parse()
	if host, _, err := net.SplitHostPort(*address); err != nil || host != "127.0.0.1" {
		log.Fatal("only 127.0.0.1 allowed")
	}
	ln, err := net.Listen("tcp4", *address)
	if err != nil {
		log.Fatal(err)
	}
	r := newRoom()
	stop := make(chan struct{})
	defer close(stop)
	go r.run(stop)
	server := &http.Server{Handler: r.handler(*static), ReadHeaderTimeout: 4 * time.Second, IdleTimeout: 25 * time.Second, MaxHeaderBytes: 8192}
	fmt.Printf("http://%s\n", ln.Addr())
	if err := server.Serve(ln); err != nil && err != http.ErrServerClosed {
		log.Fatal(err)
	}
}
