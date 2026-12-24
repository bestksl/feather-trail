//go:build cgo

package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"testing"
	"time"
)

const accountSite = "http://127.0.0.1:18769"

type testAccount struct {
	t       *testing.T
	a       *accounts
	handler http.Handler
	cookie  *http.Cookie
}

func accountFixture(t *testing.T, path string) *testAccount {
	t.Helper()
	a, err := openAccounts(path)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { a.Close() })
	mux := http.NewServeMux()
	a.routes(mux, true)
	return &testAccount{t: t, a: a, handler: mux}
}

type apiResult struct {
	Challenge     []byte `json:"challenge"`
	Participating bool   `json:"participating"`
	NameVisible   bool   `json:"nameVisible"`
	Board         string `json:"board"`
	accountState
	Rows  []rankEntry `json:"rows"`
	Mine  *rankEntry  `json:"mine"`
	Error string      `json:"error"`
}

func (c *testAccount) req(path, body string) *http.Request {
	method := "GET"
	if body != "" {
		method = "POST"
	}
	q := httptest.NewRequest(method, accountSite+"/api/"+path, strings.NewReader(body))
	if body != "" {
		q.Header.Set("Origin", accountSite)
		q.Header.Set("Content-Type", "application/json")
	}
	if c.cookie != nil {
		q.AddCookie(c.cookie)
	}
	return q
}
func (c *testAccount) call(path, body string, status int) apiResult {
	c.t.Helper()
	q := c.req(path, body)
	w := httptest.NewRecorder()
	c.handler.ServeHTTP(w, q)
	if w.Code != status {
		c.t.Fatalf("%s got status %d want %d", path, w.Code, status)
	}
	if got := w.Header().Get("Cache-Control"); !strings.Contains(got, "no-store") {
		c.t.Fatal("session response may be cached")
	}
	var resp apiResult
	if err := json.Unmarshal(w.Body.Bytes(), &resp); err != nil || !resp.Enabled || (status >= 400 && resp.Error == "") {
		c.t.Fatalf("%s malformed response: %v", path, err)
	}
	for _, ck := range w.Result().Cookies() {
		if !ck.HttpOnly || ck.SameSite == http.SameSiteNoneMode || ck.Path != "/" {
			c.t.Fatal("cookie scope")
		}
		c.cookie = ck
	}
	return resp
}

const createPlayer = `{"login":"birder","password":"testing!one","name":"春水"}`

func TestAccountPersistenceAndReset(t *testing.T) {
	path := filepath.Join(t.TempDir(), "林地 & memories.db")
	c := accountFixture(t, path)
	if st, err := os.Stat(path); err != nil || st.Mode().Perm()&0077 != 0 {
		t.Fatal("insecure database mode", err)
	}
	if c.call("me", "", 200).User != nil {
		t.Fatal("expected guest")
	}
	c.call("profile", `{"uid":1,"name":"冒名"}`, 401)
	joined := c.call("register", createPlayer, 200)
	if len(joined.Code) != 26 || joined.User.Generation != 1 || joined.User.Public || joined.User.ID != 1 {
		t.Fatal("bad registration")
	}
	c.call("profile", `{"uid":2,"name":"跨页"}`, 409)
	c.call("profile", `{"uid":1,"name":"<b>"}`, 400)
	c.call("profile", `{"uid":1,"name":"雾林","public":true}`, 200)
	c.call("journal", `{"uid":1,"generation":1,"birds":[{"bird":0,"score":91,"site":1},{"bird":359,"score":76}]}`, 200)
	c.call("journal", `{"uid":1,"generation":1,"birds":[{"bird":0,"score":50,"site":2},{"bird":359,"score":83}]}`, 200)
	c.call("journal", `{"uid":1,"generation":1,"birds":[{"bird":0,"score":100},{"bird":420,"score":83}]}`, 400)
	c.call("journal", `{"uid":1,"generation":1,"birds":[{"score":90}]}`, 400)
	c.call("journal", `{"uid":1,"generation":1,"birds":[{"bird":0,"score":90,"site":8}]}`, 400)
	c.call("journal", `{"uid":1,"generation":1,"birds":[{"bird":0,"score":101}]}`, 400)
	c.call("journal", `{"uid":1,"generation":1,"birds":[{"bird":0,"score":4,"src":"photo"}]}`, 400)
	if got := c.call("rank", "", 200); len(got.Rows) != 0 || got.Mine.Count != 0 {
		t.Fatal("private upload affected board")
	}
	old := c.cookie
	if err := c.a.Close(); err != nil {
		t.Fatal(err)
	}
	c = accountFixture(t, path)
	c.cookie = old
	got := c.call("me", "", 200)
	if got.User.Name != "雾林" || got.Code != "" || len(got.Birds) != 2 || got.Birds[0] != (birdRecord{0, 91, 3}) || got.Birds[1] != (birdRecord{359, 83, 0}) {
		t.Fatal("corrupt persisted journal", got.Birds)
	}
	c.call("reset", `{"uid":2,"generation":1}`, 409)
	reset := c.call("reset", `{"uid":1,"generation":1}`, 200)
	if reset.User.Generation != 2 || len(reset.Birds) != 0 {
		t.Fatal("reset failed")
	}
	c.call("reset", `{"uid":1,"generation":1}`, 409)
	c.call("journal", `{"uid":1,"generation":1,"birds":[{"bird":0,"score":100}]}`, 409)
	if len(c.call("me", "", 200).Birds) != 0 {
		t.Fatal("stale tab resurrected birds")
	}
}

func TestAccountPreferences(t *testing.T) {
	c := accountFixture(t, ":memory:")
	const skin = `{"uid":1,"skin":"night"}`
	const kit = `{"uid":1,"body":"Z-8","optic":"Z_180-600","sight":"evf"}`
	c.call("preferences", skin, 401)
	joined := c.call("register", createPlayer, 200)
	key := joined.User.AlbumKey
	if !regexp.MustCompile(`^[a-f0-9]{32}$`).MatchString(key) || joined.User.Preferences != (accountPreferences{}) {
		t.Fatal("missing album key or nonempty defaults")
	}
	other := accountFixture(t, ":memory:").call("register", createPlayer, 200)
	if other.User.ID != joined.User.ID || other.User.AlbumKey == key {
		t.Fatal("same uid across independent databases shared an album")
	}
	c.call("preferences", `{"uid":2,"skin":"pine"}`, 409)
	c.call("preferences", kit, 200)
	second := *c
	second.cookie = nil
	logged := second.call("login", `{"login":"birder","password":"testing!one"}`, 200)
	desired := accountPreferences{Body: "Z-8", Optic: "Z_180-600", Sight: "evf"}
	if logged.User.Preferences != desired || logged.User.AlbumKey != key {
		t.Fatal("new device did not load preferences")
	}
	desired.Skin = "night"
	if second.call("preferences", skin, 200).User.Preferences != desired {
		t.Fatal("skin update changed kit")
	}
	desired.Sight = "dot"
	if c.call("preferences", strings.Replace(kit, "evf", "dot", 1), 200).User.Preferences != desired {
		t.Fatal("kit update overwrote skin from second device")
	}
	for _, input := range []string{
		`{"uid":1}`, `{"uid":1,"skin":"invalid"}`, `{"uid":1,"skin":null}`,
		`{"uid":1,"body":"Z8","optic":"Z400"}`, `{"uid":1,"skin":"lake","body":null}`,
		`{"uid":1,"body":"Z8","optic":"Z400","sight":"dot","skin":"lake"}`,
		`{"uid":1,"skin":"lake","name":"Other"}`, `{"uid":1,"albumKey":"abc"}`,
		strings.Replace(kit, "evf", "invalid", 1),
		strings.Replace(kit, "Z-8", "", 1),
		strings.Replace(kit, "Z-8", "z/8", 1),
		strings.Replace(kit, "Z_180-600", strings.Repeat("a", 49), 1),
	} {
		c.call("preferences", input, 400)
	}
	c.call("profile", `{"uid":1,"name":"雨中"}`, 200)
	c.call("reset", `{"uid":1,"generation":1}`, 200)
	second.call("logout", `{"uid":1}`, 200)
	recovered := second.call("recover", fmt.Sprintf(`{"login":"birder","password":"testing!two","code":%q}`, joined.Code), 200)
	if recovered.User.AlbumKey != key || recovered.User.Preferences != desired {
		t.Fatal("invalid update, journal reset or password change modified preferences")
	}
}

func TestAccountPreferencesMigration(t *testing.T) {
	path := filepath.Join(t.TempDir(), "before-preferences.db")
	c := accountFixture(t, path)
	c.call("register", createPlayer, 200)
	c.call("journal", `{"uid":1,"generation":1,"birds":[{"bird":7,"score":92}]}`, 200)
	// Simulate a legacy database where this table has never existed.
	if _, err := c.a.db.Exec("DROP TABLE account_preferences"); err != nil {
		t.Fatal(err)
	}
	reopen := func() *accountUser {
		t.Helper()
		cookie := c.cookie
		if err := c.a.Close(); err != nil {
			t.Fatal(err)
		}
		c = accountFixture(t, path)
		c.cookie = cookie
		state := c.call("me", "", 200)
		if state.User == nil || len(state.Birds) != 1 || state.Birds[0].Bird != 7 {
			t.Fatal("migration lost session or journal")
		}
		return state.User
	}
	key := reopen().AlbumKey
	c.call("preferences", `{"uid":1,"skin":"mist"}`, 200)
	if user := reopen(); key == "" || key != user.AlbumKey || user.Preferences.Skin != "mist" {
		t.Fatal("preferences or album key changed on reopen")
	}
}

func TestAccountRecoveryAndRevocation(t *testing.T) {
	c := accountFixture(t, ":memory:")
	joined := c.call("register", createPlayer, 200)
	if c.cookie == nil || !c.cookie.HttpOnly {
		t.Fatal("expected protected session")
	}
	var pass, storedCode, session []byte
	if err := c.a.db.QueryRow("SELECT secret,recovery,token FROM accounts JOIN sessions USING(uid)").Scan(&pass, &storedCode, &session); err != nil {
		t.Fatal(err)
	}
	if len(pass) != 32 || len(storedCode) != 32 || len(session) != 32 || string(pass) == "testing!one" || string(storedCode) == joined.Code || string(session) == c.cookie.Value {
		t.Fatal("unexpected credential storage")
	}
	second := *c
	second.cookie = nil
	second.call("register", createPlayer, 409)
	second.call("login", `{"login":"BIRDER","password":"wrongpassword"}`, 401)
	logged := second.call("login", `{"login":"BIRDER","password":"testing!one"}`, 200)
	if logged.User.ID != joined.User.ID || second.cookie.Value == c.cookie.Value {
		t.Fatal("second device session invalid")
	}
	second.call("logout", `{"uid":2}`, 409)
	second.call("logout", `{"uid":1}`, 200)
	if second.call("me", "", 200).User != nil {
		t.Fatal("failed logout")
	}
	stale := c.a.user(c.req("me", ""))
	second.call("recover", `{"login":"birder","code":"wrong","password":"testing!two"}`, 401)
	body := fmt.Sprintf(`{"login":"birder","code":%q,"password":"testing!two"}`, joined.Code)
	recovered := second.call("recover", body, 200)
	if recovered.Code == "" || recovered.Code == joined.Code || recovered.User.ID != joined.User.ID {
		t.Fatal("recovery rotation failed")
	}
	if c.call("me", "", 200).User != nil {
		t.Fatal("old session still active")
	}
	c.call("recover", body, 401)
	c.call("login", `{"login":"birder","password":"testing!one"}`, 401)
	c.call("login", `{"login":"birder","password":"testing!two"}`, 200)
	if err := c.a.record(stale, "old-game", 18); err == nil {
		t.Fatal("stale socket not notified")
	}
	if got := c.call("me", "", 200).User; got.Count != 0 {
		t.Fatal("stale socket could score")
	}
}

func TestAccountRoomBoard(t *testing.T) {
	c := accountFixture(t, ":memory:")
	c.call("register", createPlayer, 200)
	me := c.a.user(c.req("me", ""))
	if me == nil || me.Name != "春水" {
		t.Fatal("session lookup")
	}
	var group sync.WaitGroup
	for i := 0; i < 24; i++ {
		group.Add(1)
		go func(i int) {
			defer group.Done()
			if err := c.a.record(me, fmt.Sprintf("match-%d", i), 18+i%2); err != nil {
				t.Error(err)
			}
		}(i)
	}
	group.Wait()
	first := c.call("rank", "", 200)
	if len(first.Rows) != 0 || first.Mine.Count != 2 || first.Mine.Rank != 0 {
		t.Fatal("rank opt-in violated", first)
	}
	c.call("profile", `{"uid":1,"public":true,"name":"薄雾"}`, 200)
	other := *c
	other.cookie = nil
	visitor := other.call("rank", "", 200)
	if visitor.Mine != nil || len(visitor.Rows) != 1 || visitor.Rows[0] != (rankEntry{Rank: 1, Name: "薄雾", Count: 2}) {
		t.Fatal("guest board", visitor)
	}
	other.call("register", `{"login":"match","name":"夏雨","password":"testing!two"}`, 200)
	other.call("profile", `{"uid":2,"public":true}`, 200)
	for _, id := range []int{18, 19} {
		if err := other.a.record(other.a.user(other.req("me", "")), "match-2", id); err != nil {
			t.Fatal(err)
		}
	}
	board := c.call("rank", "", 200)
	if len(board.Rows) != 2 || board.Rows[0].Rank != 1 || board.Rows[1].Rank != 1 || !board.Rows[0].Me || board.Rows[1].Me {
		t.Fatal("ranking or privacy", board.Rows)
	}
	c.call("reset", `{"generation":1,"uid":1}`, 200)
	if got := c.call("me", "", 200); got.User.Count != 2 {
		t.Fatal("reset cleared board")
	}
	if _, err := c.a.db.Exec("UPDATE sessions SET expires=0 WHERE uid=1"); err != nil {
		t.Fatal(err)
	}
	if c.call("me", "", 200).User != nil {
		t.Fatal("expired session")
	}
}

func TestAccountOriginAndLimits(t *testing.T) {
	c := accountFixture(t, ":memory:")
	for _, origin := range []string{"", "null", "http://localhost:123", "https://example.org"} {
		q := c.req("register", createPlayer)
		q.Header.Set("Origin", origin)
		w := httptest.NewRecorder()
		c.handler.ServeHTTP(w, q)
		if w.Code != 403 {
			t.Fatal("accepted invalid origin", origin)
		}
	}
	c.call("register", `{"login":"abc","name":"青鸟","password":"abc"}`, 400)
	c.call("register", `{"extra":false}`, 400)
	c.call("register", createPlayer+createPlayer, 400)
	for i := 0; i < 12; i++ {
		c.call("login", `{"login":"no-pass","password":"short"}`, 400)
	}
	c.call("login", `{"login":"no-pass","password":"short"}`, 429)

	t.Setenv("FEATHER_TRAIL_HOSTS", "birds.example:8443")
	prod := http.NewServeMux()
	c.a.routes(prod, false)
	q := httptest.NewRequest("POST", "https://birds.example:8443/api/register", strings.NewReader(createPlayer))
	q.Header.Set("Origin", "https://birds.example:8443")
	q.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	prod.ServeHTTP(w, q)
	cookies := w.Result().Cookies()
	if w.Code != 200 || len(cookies) != 1 || !cookies[0].Secure || !cookies[0].HttpOnly || cookies[0].Name != publicSession {
		t.Fatal("production session", w.Code)
	}
}

func TestAccountCasualMatch(t *testing.T) {
	first := accountFixture(t, ":memory:")
	second := *first
	first.call("register", createPlayer, 200)
	second.call("register", `{"login":"teammate","password":"testing!two","name":"海风"}`, 200)
	r := newRoom()
	r.accounts = first.a
	seat := func(c *testAccount) *member {
		who := c.a.user(c.req("me", ""))
		m := joining(who.Name, 0)
		m.who = who
		p, reason := r.join(m)
		if reason != "" {
			t.Fatal(reason)
		}
		return p
	}
	a, b := seat(first), seat(&second)
	_ = enter(t, r, "游客", 1)
	now := time.Now()
	if err := r.update(a, message{Type: "start", Seconds: 60}, now); err != "" {
		t.Fatal(err)
	}
	shot := func(p *member, id int, match string) string {
		now = now.Add(time.Second)
		return r.update(p, message{Type: "shot", Match: match, Bird: ptr(id)}, now)
	}
	id := r.race.Match
	shot(a, 18, "stale")
	shot(a, 18, "")
	shot(a, 359, id)
	if a.Kinds != 0 || first.call("me", "", 200).User.Count != 0 {
		t.Fatal("stale or out-of-roster shot accepted")
	}
	shot(a, 18, id)
	shot(a, 18, id)
	shot(b, 18, id)
	shot(b, 19, id)
	if a.Kinds != 1 || b.Kinds != 2 || len(r.race.Teams[0]) != 2 || r.race.Teams[0][0].Name != a.Name {
		t.Fatal("personal vs team deduplication")
	}
	if first.call("me", "", 200).User.Count != 1 || second.call("me", "", 200).User.Count != 2 {
		t.Fatal("match->account counts")
	}
	now = now.Add(time.Minute)
	shot(a, 19, id)
	if first.call("me", "", 200).User.Count != 1 {
		t.Fatal("late shot persisted")
	}
	if first.history().Total != 0 {
		t.Fatal("ongoing room appeared as finished")
	}
	r.broadcast(now)
	r.broadcast(now.Add(time.Second))
	for i, client := range []*testAccount{first, &second} {
		h := client.history()
		if h.Total != 1 || len(h.Rows) != 1 || h.Rows[0].Match != id ||
			h.Rows[0].Kinds != i+1 || h.Rows[0].Blue != 2 || h.Rows[0].Red != 0 || h.Rows[0].Result != "win" {
			t.Fatalf("room result differs from player %d history %+v", i, h)
		}
	}
}

func TestAccountFileIsolation(t *testing.T) {
	root := t.TempDir()
	public := filepath.Join(root, "web")
	if err := os.MkdirAll(filepath.Join(public, "assets"), 0700); err != nil {
		t.Fatal(err)
	}
	alias := filepath.Join(root, "alias")
	if err := os.Symlink(public, alias); err != nil {
		t.Fatal(err)
	}
	for _, tc := range [][2]string{
		{public, filepath.Join(public, "players.db")},
		{alias, filepath.Join(public, "assets", "players.db")},
		{public, filepath.Join(alias, "players.db")},
	} {
		if err := checkAccountLocation(tc[0], tc[1]); err == nil {
			t.Fatal("public -db accepted", tc)
		}
	}
	private := filepath.Join(root, "private.db")
	if err := checkAccountLocation(public, private); err != nil {
		t.Fatal(err)
	}
	r := newRoom()
	w := httptest.NewRecorder()
	r.handler(public).ServeHTTP(w, httptest.NewRequest("GET", accountSite+"/api/me", nil))
	if w.Code != 200 || strings.TrimSpace(w.Body.String()) != `{"enabled":false}` {
		t.Fatal("missing account capability report")
	}
	r.accounts = accountFixture(t, private).a
	if err := os.WriteFile(filepath.Join(public, "index.html"), []byte("test game"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(private, filepath.Join(public, "alias.js")); err != nil {
		t.Fatal(err)
	}
	if err := os.Link(private, filepath.Join(public, "copy.css")); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(private, filepath.Join(root, "loop.db")); err != nil {
		t.Fatal(err)
	}
	if err := checkAccountLocation(public, filepath.Join(root, "loop.db")); err == nil {
		t.Fatal("symlink -db accepted")
	}
	for path, status := range map[string]int{"/": 200, "/alias.js": 404, "/copy.css": 404} {
		w = httptest.NewRecorder()
		r.handler(public).ServeHTTP(w, httptest.NewRequest("GET", accountSite+path, nil))
		if w.Code != status {
			t.Errorf("path %s: %d", path, w.Code)
		}
	}
}

func TestJournalLeaderboard(t *testing.T) {
	c := accountFixture(t, ":memory:")
	guest := *c
	const path = "rank?board=journal"
	if u := c.call("register", createPlayer, 200).User; u.Public || u.JournalRank {
		t.Fatal("nickname visibility must be explicit")
	}
	c.call("journal", `{"uid":1,"generation":1,"birds":[{"bird":3,"score":91,"site":1},{"bird":359,"score":50}]}`, 200)
	c.call("journal", `{"uid":1,"generation":1,"birds":[{"bird":3,"score":94,"site":2}]}`, 200)
	check := func(name string) {
		t.Helper()
		state := c.call("me", "", 200)
		if state.User.Count != 0 || state.User.JournalCount != 2 || state.User.JournalCount != len(state.Birds) {
			t.Fatal("journal totals must be independent of live races and nickname visibility")
		}
		got := guest.call(path, "", 200)
		if got.Board != "journal" || got.Mine != nil || len(got.Rows) != 1 || got.Rows[0] != (rankEntry{Rank: 1, Name: name, Count: 2}) {
			t.Fatal(got)
		}
		own := c.call(path, "", 200)
		if !own.Participating || own.NameVisible != (name != "匿名鸟友") || own.Mine == nil || own.Mine.ID != 1 || own.Mine.Rank != 1 || !own.Rows[0].Me || own.Rows[0].Name != name {
			t.Fatal(own)
		}
	}
	check("匿名鸟友")
	c.call("profile", `{"uid":1,"public":true,"name":"溪边绣眼"}`, 200)
	check("匿名鸟友")
	if u := c.call("profile", `{"uid":1,"journalRank":true}`, 200).User; !u.JournalRank || !u.Public {
		t.Fatal("independent choices")
	}
	c.call("profile", `{"uid":1,"public":false}`, 200)
	check("溪***眼")
	if got := c.call("rank", "", 200); got.Participating || len(got.Rows) != 0 {
		t.Fatal(got)
	}
	c.call("profile", `{"uid":1,"journalRank":false}`, 200)
	check("匿名鸟友")
	if journalName("山雀") != "山***" || journalName("鸟") != "匿名鸟友" || journalName("🦉小鸟") != "🦉***鸟" {
		t.Fatal("mask")
	}
	for i := 2; i <= 102; i++ {
		_, err := c.a.db.Exec(`INSERT INTO accounts(uid,login,nickname,salt,secret,recovery,created) VALUES(?,?,'hidden',X'01',X'02',X'03',0)`, i, fmt.Sprint(i))
		if err != nil {
			t.Fatal(err)
		}
		_, err = c.a.db.Exec(`INSERT INTO journal(uid,bird,score,site) VALUES(?,0,91,1),(?,1,98,1),(?,2,80,2)`, i, i, i)
		if err != nil {
			t.Fatal(err)
		}
	}
	got := c.call(path, "", 200)
	if len(got.Rows) != 102 || got.Rows[99].ID != 0 || got.Rows[99].Rank != 1 || got.Rows[101].Rank != 102 || *got.Mine != (rankEntry{ID: 1, Rank: 102, Name: "溪边绣眼", Count: 2, Me: true}) {
		t.Fatal(got)
	}
	c.call("reset", `{"generation":1,"uid":1}`, 200)
	if got := c.call(path, "", 200); got.Mine.Count != 0 || got.Mine.Rank != 0 {
		t.Fatal(got)
	}
}

func TestResumeSession(t *testing.T) {
	c := accountFixture(t, ":memory:")
	c.call("register", createPlayer, 200)
	initial := c.cookie
	set := func(ttl time.Duration) {
		if _, err := c.a.db.Exec("UPDATE sessions SET expires=?", time.Now().Add(ttl).Unix()); err != nil {
			t.Fatal(err)
		}
	}
	c.call("me", "", 200)
	if c.cookie != initial {
		t.Fatal("renewed too early")
	}
	set(time.Hour)
	if c.call("me", "", 200).User == nil || c.cookie == initial || c.cookie.Value != initial.Value || c.cookie.Expires.Before(time.Now().Add(29*24*time.Hour)) {
		t.Fatal("valid session not renewed")
	}
	renewed := c.cookie
	if c.call("me", "", 200).User == nil || renewed != c.cookie {
		t.Fatal("wrote cookie on each read")
	}
	set(-time.Minute)
	if c.call("me", "", 200).User != nil || renewed != c.cookie {
		t.Fatal("expired session revived")
	}
}
