//go:build cgo

package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

const (
	testCloudRelay  = "synthetic-local-relay"
	testCloudOpenA  = "wx_fixture_a"
	testCloudOpenB  = "wx_fixture_b"
	testRelayHeader = "X-Cloud-Relay-Secret"
	testOpenHeader  = "X-Cloud-Wechat-OpenID"
)

func cloudTestConfig() CloudConfig {
	return CloudConfig{
		Enabled: true, IdentityMode: "gateway", RelaySecret: testCloudRelay,
		LinkPepper: []byte("synthetic-local-link-pepper"), SessionTTL: 7 * 24 * time.Hour,
		RelayHeader: testRelayHeader, OpenIDHeader: testOpenHeader,
	}
}

type cloudHTTPFixture struct {
	t       *testing.T
	a       *accounts
	api     *cloudAPI
	handler http.Handler
	now     time.Time
	dbPath  string
}

func newCloudHTTPFixture(t *testing.T) *cloudHTTPFixture {
	t.Helper()
	f := &cloudHTTPFixture{
		t: t, now: time.Unix(1797955200, 0), dbPath: filepath.Join(t.TempDir(), "cloud.sqlite3"),
	}
	f.open()
	t.Cleanup(func() { f.a.Close() })
	return f
}

func (f *cloudHTTPFixture) open() {
	f.t.Helper()
	var err error
	f.a, err = openAccounts(f.dbPath)
	if err != nil {
		f.t.Fatal(err)
	}
	f.api = newCloudAPI(f.a, cloudTestConfig(), true)
	f.api.now = func() time.Time { return f.now }
	mux := http.NewServeMux()
	f.a.routes(mux, true)
	mux.Handle(cloudPrefix+"/", f.api)
	f.handler = mux
}

func (f *cloudHTTPFixture) reopen() {
	f.t.Helper()
	if err := f.a.Close(); err != nil {
		f.t.Fatal(err)
	}
	f.open()
}

func (f *cloudHTTPFixture) register(login, name string) *testAccount {
	f.t.Helper()
	user := &testAccount{t: f.t, a: f.a, handler: f.handler}
	user.call("register", fmt.Sprintf(`{"login":%q,"password":"synthetic-password","name":%q}`, login, name), 200)
	return user
}

type cloudHTTPResult struct {
	Enabled       bool               `json:"enabled"`
	SchemaVersion int                `json:"schemaVersion"`
	Authenticated bool               `json:"authenticated"`
	Code          string             `json:"code"`
	Error         string             `json:"error"`
	State         string             `json:"state"`
	ChallengeID   string             `json:"challengeId"`
	ExpiresAt     int64              `json:"expiresAt"`
	ExpiresIn     int64              `json:"expiresIn"`
	Revision      int64              `json:"revision"`
	Generation    int64              `json:"generation"`
	Session       cloudTicket        `json:"session"`
	User          *cloudPublicUser   `json:"user"`
	Preferences   accountPreferences `json:"preferences"`
	Duplicate     bool               `json:"duplicate"`
	OpID          string             `json:"opId"`
	Applied       cloudSaveApplied   `json:"applied"`
	Journal       []birdRecord       `json:"journal"`
	Album         CloudAlbum         `json:"album"`
	Reason        string             `json:"reason"`
	CanLink       *bool              `json:"canLink"`
	Wechat        struct {
		OpenIDHint string `json:"openidHint"`
	} `json:"wechat"`
	Target cloudUIDOnly `json:"target"`
}

func (f *cloudHTTPFixture) request(path, body, token string, cookie *http.Cookie) *http.Request {
	method := http.MethodGet
	if body != "" {
		method = http.MethodPost
	}
	req := httptest.NewRequest(method, accountSite+cloudPrefix+path, strings.NewReader(body))
	if body != "" {
		req.Header.Set("Content-Type", "application/json")
	}
	if cookie != nil {
		req.Header.Set("Origin", accountSite)
		req.AddCookie(cookie)
	}
	req.Header.Set(testRelayHeader, testCloudRelay)
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	return req
}

func (f *cloudHTTPFixture) call(req *http.Request, status int, code string) cloudHTTPResult {
	f.t.Helper()
	w := httptest.NewRecorder()
	f.handler.ServeHTTP(w, req)
	if w.Code != status {
		f.t.Fatalf("%s %s: status %d, want %d: %s", req.Method, req.URL.Path, w.Code, status, w.Body)
	}
	headers := w.Header()
	if headers.Get("Content-Type") != "application/json; charset=utf-8" ||
		headers.Get("Cache-Control") != "private, no-store" ||
		headers.Get("X-Content-Type-Options") != "nosniff" ||
		headers.Get("Access-Control-Allow-Origin") != "" || headers.Get("Set-Cookie") != "" {
		f.t.Fatalf("invalid cloud headers on %s: %v", req.URL.Path, headers)
	}
	var got cloudHTTPResult
	if err := json.Unmarshal(w.Body.Bytes(), &got); err != nil {
		f.t.Fatalf("invalid JSON on %s: %v", req.URL.Path, err)
	}
	if code != "" && got.Code != code {
		f.t.Fatalf("%s: got code %q, want %q", req.URL.Path, got.Code, code)
	}
	if strings.Contains(w.Body.String(), testCloudOpenA) || strings.Contains(w.Body.String(), testCloudOpenB) ||
		strings.Contains(w.Body.String(), `"login"`) || strings.Contains(w.Body.String(), `"recovery"`) {
		f.t.Fatalf("private account fields returned from %s", req.URL.Path)
	}
	return got
}

func (f *cloudHTTPFixture) wx(path, body, token string, status int, code string) cloudHTTPResult {
	f.t.Helper()
	return f.call(f.request(path, body, token, nil), status, code)
}

func (f *cloudHTTPFixture) web(path, body string, cookie *http.Cookie, status int, code string) cloudHTTPResult {
	f.t.Helper()
	req := f.request(path, body, "", cookie)
	req.Header.Del(testRelayHeader)
	return f.call(req, status, code)
}

func (f *cloudHTTPFixture) session(openID string) cloudHTTPResult {
	f.t.Helper()
	req := f.request("/session", `{"schemaVersion":1,"code":{"ignored":true}}`, "", nil)
	req.Header.Set(testOpenHeader, openID)
	got := f.call(req, 200, "")
	if !got.Enabled || got.SchemaVersion != 1 || got.User == nil || !cloudHexID.MatchString(got.User.AlbumKey) ||
		!cloudHexToken.MatchString(got.Session.Token) || got.Session.ExpiresAt != f.now.Add(7*24*time.Hour).Unix() {
		f.t.Fatal("bad session shape")
	}
	return got
}

func cloudTestCode(code string) string {
	return fmt.Sprintf(`{"schemaVersion":1,"code":%q}`, code)
}

func cloudTestFinal(id string) string {
	return fmt.Sprintf(`{"schemaVersion":1,"challengeId":%q}`, id)
}

func (f *cloudHTTPFixture) bind(start cloudHTTPResult, web *testAccount) cloudHTTPResult {
	f.t.Helper()
	ch := f.wx("/link/start", `{"schemaVersion":1}`, start.Session.Token, 200, "")
	f.web("/link/confirm", cloudTestCode(ch.Code), web.cookie, 200, "")
	return f.wx("/link/final", cloudTestFinal(ch.ChallengeID), start.Session.Token, 200, "")
}

func TestCloudRoutesAndInput(t *testing.T) {
	f := newCloudHTTPFixture(t)
	f.api.config.Enabled = false
	disabled := f.wx("/status", "", "", 200, "")
	if disabled.Enabled || disabled.Error == "" || disabled.Code != "" {
		t.Fatal("bad disabled status response")
	}
	f.wx("/session", `{"schemaVersion":1}`, "", 503, "cloud_disabled")
	room := newRoom()
	room.cloud = cloudTestConfig()
	for _, static := range []string{"", t.TempDir()} {
		handler := room.handler(static)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, f.request("/status", "", "", nil))
		if rec.Code != 200 || !strings.Contains(rec.Body.String(), `"enabled":false`) {
			t.Fatal("room mux did not mount disabled cloud status")
		}
	}
	f.api.config.Enabled = true
	if f.wx("/status", "", "", 200, "").Authenticated {
		t.Fatal("anonymous status authenticated")
	}
	req := f.request("/status", "", "", nil)
	req.Header.Del(testRelayHeader)
	f.call(req, 403, "forbidden")
	req = f.request("/session", `{"schemaVersion":1}`, "", nil)
	req.Header.Add(testRelayHeader, testCloudRelay)
	req.Header.Set(testOpenHeader, testCloudOpenA)
	f.call(req, 403, "forbidden")
	f.wx("/session", `{"schemaVersion":1}`, "", 403, "forbidden")
	f.wx("/status", "", strings.Repeat("A", 64), 401, "unauthenticated")
	f.wx("/unknown", "", "", 404, "not_found")
	f.wx("/logout", "", "", 405, "method_not_allowed")

	s := f.session(testCloudOpenA)
	again := f.session(testCloudOpenA)
	if s.User.ID != again.User.ID || s.User.AlbumKey != again.User.AlbumKey || s.Session.Token == again.Session.Token {
		t.Fatal("gateway login lost identity or reused token")
	}
	got := f.wx("/status", "", s.Session.Token, 200, "")
	if !got.Authenticated || got.Revision != 0 || got.Generation != 1 {
		t.Fatal("bad authenticated status")
	}
	bad := []struct {
		body string
		code string
	}{
		{`{"schemaVersion":2}`, "schema_version_mismatch"},
		{`{"schemaVersion":"1"}`, "schema_version_mismatch"},
		{`{"generation":1}`, "schema_version_mismatch"},
		{`{"schemaVersion":1}{}`, "bad_input"},
		{`{"schemaVersion":1,"generation":1,"opId":"bad-input","journal":[{"bird":18,"score":90}]}`, "bad_input"},
		{`{"schemaVersion":1,"generation":1,"opId":"bad-input","journal":[{"bird":360,"score":90,"site":1}]}`, "bad_input"},
		{`{"schemaVersion":1,"generation":1,"opId":"bad-input","preferences":{"body":"nikon"}}`, "bad_input"},
		{`{"schemaVersion":1,"generation":1,"opId":"bad-input","preferences":{"skin":"missing"}}`, "bad_input"},
		{`{"schemaVersion":1,"generation":1,"opId":"bad-input","album":{"guide":{"b018":1}}}`, "bad_input"},
		{`{"schemaVersion":1,"generation":1,"opId":"bad-input","album":{"lakeRecords":[null]}}`, "bad_input"},
		{`{"schemaVersion":1,"generation":1,"opId":"bad-input","album":{"photos":[{"id":"x","mm":0}]}}`, "bad_input"},
		{`{"schemaVersion":1,"generation":1,"opId":"bad-input","album":{"photos":[{"id":"x","fstop":0}]}}`, "bad_input"},
		{`{"schemaVersion":1,"generation":1,"opId":"bad-input","album":{"photos":[{"id":"x","iso":null}]}}`, "bad_input"},
		{`{"schemaVersion":1,"generation":1,"opId":"bad-input","album":{"photos":[{"id":"x","image":"forbidden-data"}]}}`, "bad_input"},
		{`{"schemaVersion":1,"generation":1,"opId":"bad-input","sourceId":"wx:a","album":{}}`, "bad_input"},
	}
	for _, tc := range bad {
		f.wx("/save", tc.body, s.Session.Token, 400, tc.code)
	}
	req = f.request("/save", `{"schemaVersion":1}`, s.Session.Token, nil)
	req.Header.Set("Content-Type", "text/plain")
	f.call(req, 415, "bad_content_type")
	f.wx("/save", `{"schemaVersion":1}`+strings.Repeat(" ", cloudBodyLimit), s.Session.Token, 413, "payload_too_large")
	empty := f.wx("/save", "", s.Session.Token, 200, "")
	if empty.Album.Guide == nil || empty.Album.DeletedPhotos == nil || empty.Journal == nil || empty.Revision != 0 {
		t.Fatal("invalid requests mutated empty save or broke default arrays")
	}
}

func TestCloudBindingAndRestart(t *testing.T) {
	f := newCloudHTTPFixture(t)
	webA, webB := f.register("synthetic-a", "青鸟"), f.register("synthetic-b", "白鹭")
	webID := webA.call("me", "", 200).User.ID
	a, b := f.session(testCloudOpenA), f.session(testCloudOpenB)
	otherA := f.session(testCloudOpenA)
	token, otherToken, bToken := a.Session.Token, otherA.Session.Token, b.Session.Token
	old := f.wx("/link/start", `{"schemaVersion":1}`, token, 200, "")
	ch := f.wx("/link/start", `{"schemaVersion":1}`, token, 200, "")
	if ch.ExpiresIn != 300 || !cloudHexID.MatchString(ch.ChallengeID) || len(ch.Code) != 9 {
		t.Fatal("invalid challenge format")
	}
	oldState := f.wx("/link/state?challengeId="+old.ChallengeID, "", token, 200, "")
	if oldState.State != "cancelled" {
		t.Fatal("new challenge did not cancel previous challenge")
	}
	f.web("/link/preview", cloudTestCode(old.Code), webA.cookie, 409, "challenge_used")
	f.wx("/link/state?challengeId="+ch.ChallengeID, "", bToken, 403, "challenge_mismatch")
	f.wx("/link/state?challengeId="+strings.Repeat("a", 32), "", token, 404, "not_found")
	f.wx("/link/final", cloudTestFinal(ch.ChallengeID), bToken, 403, "challenge_mismatch")
	f.wx("/link/final", cloudTestFinal(ch.ChallengeID), token, 409, "not_confirmed")
	f.web("/link/preview", cloudTestCode("ABCDEFG2"), webA.cookie, 404, "challenge_not_found")
	req := f.request("/link/preview", cloudTestCode(ch.Code), token, webA.cookie)
	req.Header.Set("Origin", "https://different-origin.invalid")
	f.call(req, 403, "forbidden")
	req = f.request("/link/preview", cloudTestCode(ch.Code), token, nil)
	req.Header.Set("Origin", accountSite)
	f.call(req, 401, "unauthenticated")
	f.web("/link/preview", cloudTestCode("II00--0000"), webA.cookie, 400, "bad_input")
	preview := f.web("/link/preview", cloudTestCode(" "+strings.ToLower(ch.Code)+" "), webA.cookie, 200, "")
	if preview.CanLink == nil || !*preview.CanLink || preview.Target.ID != webID ||
		preview.State != "started" || preview.Wechat.OpenIDHint == "" {
		t.Fatal("invalid link preview")
	}
	f.web("/link/confirm", cloudTestCode(ch.Code), webA.cookie, 200, "")
	f.web("/link/confirm", cloudTestCode(ch.Code), webA.cookie, 200, "")
	f.web("/link/preview", cloudTestCode(ch.Code), webA.cookie, 409, "challenge_used")
	f.web("/link/confirm", cloudTestCode(ch.Code), webB.cookie, 409, "challenge_taken")
	f.reopen()
	poll := f.wx("/link/state?challengeId="+ch.ChallengeID, "", token, 200, "")
	if poll.State != "web_confirmed" {
		t.Fatal("web confirmation did not survive restart")
	}
	linked := f.wx("/link/final", cloudTestFinal(ch.ChallengeID), token, 200, "")
	if linked.User.ID != webID || linked.State != "linked" || linked.Revision != 0 || linked.Generation != 1 {
		t.Fatal("final did not return the confirmed account")
	}
	f.wx("/link/final", cloudTestFinal(ch.ChallengeID), token, 401, "session_revoked")
	f.wx("/link/final", cloudTestFinal(ch.ChallengeID), linked.Session.Token, 409, "challenge_used")
	f.reopen()
	f.wx("/status", "", otherToken, 401, "session_revoked")
	recovered := f.session(testCloudOpenA)
	if recovered.User.ID != webID || recovered.User.AlbumKey != linked.User.AlbumKey {
		t.Fatal("linked identity did not recover after restart")
	}
	f.wx("/logout", `{"schemaVersion":1}`, linked.Session.Token, 200, "")
	f.reopen()
	f.wx("/logout", `{"schemaVersion":1}`, linked.Session.Token, 401, "session_revoked")
	f.wx("/status", "", recovered.Session.Token, 200, "")

	chB := f.wx("/link/start", `{"schemaVersion":1}`, bToken, 200, "")
	conflict := f.web("/link/preview", cloudTestCode(chB.Code), webA.cookie, 200, "")
	if conflict.CanLink == nil || *conflict.CanLink || conflict.Reason != "uid_already_bound" {
		t.Fatal("already bound account was offered for linking")
	}
	f.web("/link/confirm", cloudTestCode(chB.Code), webA.cookie, 409, "uid_already_bound")
	f.now = time.Unix(chB.ExpiresAt, 0)
	if f.wx("/link/state?challengeId="+chB.ChallengeID, "", bToken, 200, "").State != "expired" {
		t.Fatal("expired challenge poll")
	}
	f.web("/link/preview", cloudTestCode(chB.Code), webB.cookie, 410, "challenge_expired")
	f.wx("/link/final", cloudTestFinal(chB.ChallengeID), bToken, 410, "challenge_expired")
	f.now = time.Unix(b.Session.ExpiresAt, 0)
	f.wx("/status", "", bToken, 401, "session_expired")
}

func TestCloudSourceWriteBlocksLinkAndFinalRollsBack(t *testing.T) {
	f := newCloudHTTPFixture(t)
	web := f.register("synthetic-a", "青鸟")
	a, b := f.session(testCloudOpenA), f.session(testCloudOpenB)
	token := a.Session.Token
	ch := f.wx("/link/start", `{"schemaVersion":1}`, token, 200, "")
	f.web("/link/confirm", cloudTestCode(ch.Code), web.cookie, 200, "")
	if _, err := f.a.db.Exec(`CREATE TRIGGER fail_session BEFORE INSERT ON wechat_sessions BEGIN SELECT RAISE(FAIL, 'synthetic session failure'); END`); err != nil {
		t.Fatal(err)
	}
	f.wx("/link/final", cloudTestFinal(ch.ChallengeID), token, 503, "unavailable")
	if f.wx("/link/state?challengeId="+ch.ChallengeID, "", token, 200, "").State != "web_confirmed" {
		t.Fatal("failed final consumed challenge or revoked original session")
	}
	if _, err := f.a.db.Exec("DROP TRIGGER fail_session"); err != nil {
		t.Fatal(err)
	}
	f.wx("/save", `{"schemaVersion":1,"generation":1,"opId":"source-data-a","journal":[{"bird":18,"score":90,"site":1}]}`, token, 200, "")
	f.wx("/link/final", cloudTestFinal(ch.ChallengeID), token, 409, "wechat_account_has_data")
	f.wx("/link/start", `{"schemaVersion":1}`, token, 409, "wechat_account_has_data")
	if got := f.wx("/save", "", token, 200, ""); got.User.ID != a.User.ID || len(got.Journal) != 1 {
		t.Fatal("failed final changed source identity or journal")
	}
	f.bind(b, web)
}

func TestCloudSaveMigrationVersionsAndRollback(t *testing.T) {
	f := newCloudHTTPFixture(t)
	webA, webB := f.register("synthetic-a", "青鸟"), f.register("synthetic-b", "白鹭")
	aUID, bUID := webA.call("me", "", 200).User.ID, webB.call("me", "", 200).User.ID
	a := f.bind(f.session(testCloudOpenA), webA).Session.Token
	b := f.bind(f.session(testCloudOpenB), webB).Session.Token
	deviceA := f.session(testCloudOpenA).Session.Token
	webA.call("journal", fmt.Sprintf(`{"uid":%d,"generation":1,"birds":[{"bird":18,"score":96,"site":1}]}`, aUID), 200)
	webA.call("preferences", fmt.Sprintf(`{"uid":%d,"skin":"night"}`, aUID), 200)
	webB.call("journal", fmt.Sprintf(`{"uid":%d,"generation":1,"birds":[{"bird":42,"score":88,"site":4}]}`, bUID), 200)
	if current := f.wx("/status", "", a, 200, ""); current.Revision != 2 || current.Generation != 1 {
		t.Fatal("Web writes did not advance shared revision exactly once each")
	}

	const legacy = `{"schemaVersion":1,"generation":1,"opId":"legacy-a-attempt","sourceId":"wx:fixture-a:feather-trail-wx-1","migrationId":"migration-a-0001","baseRevision":0,
		"journal":[{"bird":18,"score":92,"site":2}],
		"preferences":{"skin":"pine","body":"nikon","optic":"640","sight":"evf"},
		"album":{"guide":{"b18":2,"i2":1},"mountainRecords":[18],"islandRecords":[19],
		"photos":[{"id":"bird-a","key":"b18","mm":600,"time":1734656000000},{"id":"macro-a","key":"i2","note":"合成微距","pan":true,"habitat":false,"flight":true,"time":1734656100000},{"id":"guest-a","key":"","guest":true,"time":1734656200000}]}}`
	first := f.wx("/save", legacy, a, 200, "")
	if first.Revision != 3 || first.Duplicate || !first.Applied.Imported || first.Applied.Journal != 1 ||
		first.Applied.Album.Guide != 2 || first.Applied.Album.Records != 1 || first.Applied.Album.Photos != 3 ||
		strings.Join(first.Applied.Preferences, ",") != "camera" || first.Preferences.Skin != "night" ||
		first.Preferences.Body != "nikon" {
		t.Fatalf("bad legacy result: %+v", first.Applied)
	}
	other := f.wx("/save", "", b, 200, "")
	if other.User.ID != bUID || other.Revision != 1 || len(other.Album.Photos) != 0 ||
		len(other.Journal) != 1 || other.Journal[0].Bird != 42 {
		t.Fatal("cross-account data leak")
	}
	read := f.wx("/save", "", deviceA, 200, "")
	if read.User.ID != aUID || len(read.Journal) != 2 || read.Journal[0] != (birdRecord{Bird: 18, Score: 96, Site: 3}) ||
		read.Journal[1] != (birdRecord{Bird: 19, Site: 4}) || len(read.Album.Photos) != 3 ||
		read.Album.Photos[0].ID != "guest-a" || read.Album.Photos[0].MM != nil ||
		read.Album.Photos[1].Habitat == nil || *read.Album.Photos[1].Habitat {
		t.Fatal("legacy metadata, pointers, scores, site flags or ordering lost across devices")
	}
	webRead := webA.call("me", "", 200)
	if webRead.Birds[0] != read.Journal[0] || webRead.Birds[1] != read.Journal[1] ||
		webRead.User.Preferences != read.Preferences {
		t.Fatal("Web cannot read cloud journal and preferences")
	}

	const pref = `{"schemaVersion":1,"generation":1,"opId":"normal-pref-a","baseRevision":2,"preferences":{"skin":"lake","body":"nikon","optic":"640","sight":"dot"}}`
	stale := f.wx("/save", pref, deviceA, 409, "revision_stale")
	if stale.Revision != 3 || stale.Generation != 1 {
		t.Fatal("missing current versions on revision conflict")
	}
	prefRetry := strings.Replace(pref, `"baseRevision":2`, `"baseRevision":3`, 1)
	got := f.wx("/save", prefRetry, deviceA, 200, "")
	if got.Revision != 4 || strings.Join(got.Applied.Preferences, ",") != "skin,camera" {
		t.Fatal("retry after revision conflict or group updates failed")
	}
	f.wx("/save", pref, deviceA, 409, "op_conflict")
	f.reopen()
	webA.handler = f.handler
	again := f.wx("/save", legacy, a, 200, "")
	if !again.Duplicate || again.Revision != 4 || again.Applied.Album != first.Applied.Album {
		t.Fatal("migration replay lost receipt after restart")
	}
	newOp := strings.Replace(legacy, "legacy-a-attempt", "legacy-a-retry", 1)
	again = f.wx("/save", newOp, deviceA, 200, "")
	if !again.Duplicate || again.Revision != 4 || again.OpID != "legacy-a-retry" {
		t.Fatal("migration source receipt did not deduplicate another operation")
	}
	f.wx("/save", strings.Replace(newOp, "migration-a-0001", "migration-a-0002", 1), a, 409, "import_conflict")
	f.wx("/save", strings.Replace(newOp, `"score":92`, `"score":93`, 1), a, 409, "import_conflict")

	if _, err := f.a.db.Exec(`CREATE TRIGGER fail_cloud_import BEFORE INSERT ON cloud_imports
		BEGIN SELECT RAISE(FAIL, 'synthetic receipt failure'); END`); err != nil {
		t.Fatal(err)
	}
	const failing = `{"schemaVersion":1,"generation":1,"opId":"rollback-case","sourceId":"wx:new-source","migrationId":"rollback-migration","journal":[{"bird":60,"score":90,"site":1}],"preferences":{"skin":"polar"},"album":{"photos":[{"id":"failed-photo"}]}}`
	f.wx("/save", failing, a, 503, "unavailable")
	persisted := f.wx("/save", "", a, 200, "")
	if persisted.Revision != 4 || len(persisted.Journal) != 2 || len(persisted.Album.Photos) != 3 || persisted.Preferences.Skin != "lake" {
		t.Fatal("receipt failure left partial save")
	}
	var count int
	if err := f.a.db.QueryRow("SELECT count(*) FROM cloud_ops WHERE uid=? AND op_id='rollback-case'", aUID).Scan(&count); err != nil || count != 0 {
		t.Fatal("receipt failure left an op receipt", err)
	}
	if _, err := f.a.db.Exec("DROP TRIGGER fail_cloud_import"); err != nil {
		t.Fatal(err)
	}
	if f.wx("/save", failing, deviceA, 200, "").Revision != 5 {
		t.Fatal("failed save was not retriable")
	}
	noChange := f.wx("/save", `{"schemaVersion":1,"generation":1,"opId":"no-change-a","journal":[{"bird":18,"score":10,"site":1}]}`, a, 200, "")
	if noChange.Revision != 6 || noChange.Applied.Journal != 0 {
		t.Fatal("a committed no-change operation did not advance revision once")
	}
	webA.call("reset", fmt.Sprintf(`{"uid":%d,"generation":1}`, aUID), 200)
	gen := f.wx("/save", legacy, deviceA, 409, "generation_stale")
	if gen.Revision != 7 || gen.Generation != 2 {
		t.Fatal("generation stale must override matching old receipts")
	}
	f.wx("/save", strings.Replace(legacy, `"score":92`, `"score":93`, 1), deviceA, 409, "op_conflict")
	f.wx("/save", `{"schemaVersion":1,"generation":1,"opId":"fresh-but-stale","album":{}}`, a, 409, "generation_stale")
	webA.call("undo", fmt.Sprintf(`{"uid":%d,"generation":2}`, aUID), 200)
	undo := f.wx("/save", "", a, 200, "")
	if undo.Revision != 8 || undo.Generation != 2 || len(undo.Journal) != 3 {
		t.Fatal("Web undo did not advance revision and preserve generation")
	}
}

func TestCloudWebAlbumAcrossClients(t *testing.T) {
	f := newCloudHTTPFixture(t)
	webA, webB := f.register("synthetic-a", "青鸟"), f.register("synthetic-b", "白鹭")
	uid := webA.call("me", "", 200).User.ID
	token := f.bind(f.session(testCloudOpenA), webA).Session.Token
	other := f.bind(f.session(testCloudOpenB), webB).Session.Token
	webWrite := func(op, album string) string {
		return fmt.Sprintf(`{"schemaVersion":1,"generation":1,"uid":%d,"opId":%q,"album":%s}`, uid, op, album)
	}
	wxWrite := func(op, album string) string {
		return fmt.Sprintf(`{"schemaVersion":1,"generation":1,"opId":%q,"album":%s}`, op, album)
	}

	const photo = `{"photos":[{"id":"local-web-photo","name":"本地照片","score":0,"flying":false}]}`
	req := f.request("/web/album", "", token, nil)
	f.call(req, 401, "unauthenticated")
	req = f.request("/web/album", webWrite("web-00001", photo), "", webA.cookie)
	req.Header.Set("Origin", "https://different-origin.invalid")
	f.call(req, 403, "forbidden")
	f.web("/web/album", webWrite("web-00001", photo), webB.cookie, 409, "account_changed")
	f.web("/web/album", strings.Replace(webWrite("web-00001", photo), `"album":`, `"journal":[],"album":`, 1), webA.cookie, 400, "bad_input")
	f.web("/web/album", strings.Replace(webWrite("web-00001", photo), `"album":`, `"sourceId":"wx:test","album":`, 1), webA.cookie, 400, "bad_input")

	insert := f.web("/web/album", webWrite("web-00001", photo), webA.cookie, 200, "")
	if insert.Revision != 1 || insert.Applied.Album.Photos != 1 || insert.User != nil {
		t.Fatal("incorrect Web album write response")
	}
	read := f.wx("/save", "", token, 200, "")
	if len(read.Album.Photos) != 1 || read.Album.Photos[0].ID != "local-web-photo" ||
		read.Album.Photos[0].Score == nil || *read.Album.Photos[0].Score != 0 ||
		read.Album.Photos[0].Flying == nil || *read.Album.Photos[0].Flying ||
		read.Album.Photos[0].MM != nil {
		t.Fatal("Web insert is not visible to WeChat or has incorrect zero values")
	}
	f.wx("/save", wxWrite("web-00001", photo), token, 409, "op_conflict")
	f.web("/web/album", webWrite("web-00002", `{"deletedPhotos":["local-web-photo"]}`), webA.cookie, 200, "")
	if response := f.wx("/save", "", token, 200, ""); len(response.Album.Photos) != 0 ||
		len(response.Album.DeletedPhotos) != 1 || response.Album.DeletedPhotos[0] != "local-web-photo" {
		t.Fatal("Web tombstone did not reach WeChat")
	}
	if got := f.wx("/save", wxWrite("wx-000001", photo), token, 200, ""); got.Applied.Album.Photos != 0 {
		t.Fatal("WeChat resurrected Web tombstone")
	}
	f.wx("/save", wxWrite("wx-000002", `{"photos":[{"id":"local-wechat-photo","guest":true}]}`), token, 200, "")
	view := f.web("/web/album", "", webA.cookie, 200, "")
	if view.User == nil || view.User.ID != uid || view.User.AlbumKey != "" || view.User.Name != "" ||
		len(view.Album.Photos) != 1 || view.Album.Photos[0].ID != "local-wechat-photo" {
		t.Fatal("WeChat insert is not visible to Web or exposed extra account fields")
	}
	f.web("/web/album", webWrite("wx-000002", photo), webA.cookie, 409, "op_conflict")
	f.wx("/save", wxWrite("wx-000003", `{"deletedPhotos":["local-wechat-photo"]}`), token, 200, "")
	f.web("/web/album", webWrite("web-00003", `{"photos":[{"id":"local-wechat-photo"}]}`), webA.cookie, 200, "")
	if got := f.web("/web/album", "", webA.cookie, 200, ""); len(got.Album.Photos) != 0 || len(got.Album.DeletedPhotos) != 2 {
		t.Fatal("WeChat deletion did not reach Web or Web resurrected a photo")
	}
	if duplicate := f.web("/web/album", webWrite("web-00001", photo), webA.cookie, 200, ""); !duplicate.Duplicate ||
		duplicate.Revision != 6 || duplicate.Applied.Album.Photos != 1 {
		t.Fatal("Web album receipt replay did not retain first result and current revision")
	}
	if got := f.web("/web/album", "", webB.cookie, 200, ""); len(got.Album.Photos) != 0 || len(got.Album.DeletedPhotos) != 0 || got.Revision != 0 {
		t.Fatal("Web account B saw account A album")
	}
	if got := f.wx("/save", "", other, 200, ""); len(got.Album.Photos) != 0 || len(got.Album.DeletedPhotos) != 0 || got.Revision != 0 {
		t.Fatal("WeChat account B saw account A album")
	}
}

func TestCloudCodeExchange(t *testing.T) {
	f := newCloudHTTPFixture(t)
	f.api.config.IdentityMode = "code2session"
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// The only SQLite connection must be available during the HTTP call.
		ctx, cancel := context.WithTimeout(r.Context(), time.Second)
		defer cancel()
		var value int
		if err := f.a.db.QueryRowContext(ctx, "SELECT 1").Scan(&value); err != nil {
			t.Error("room held a SQLite transaction during code exchange", err)
			w.WriteHeader(503)
			return
		}
		q := r.URL.Query()
		if r.Method != "GET" || q.Get("appid") != "synthetic-app" || q.Get("secret") != "synthetic-secret" ||
			q.Get("grant_type") != "authorization_code" {
			t.Error("incorrect code exchange parameters")
		}
		switch q.Get("js_code") {
		case "synthetic-code-a":
			fmt.Fprint(w, `{"openid":"wx_fixture_a","session_key":"synthetic-private"}`)
		case "synthetic-stale-code":
			fmt.Fprint(w, `{"errcode":40029}`)
		case "synthetic-reused-code":
			fmt.Fprint(w, `{"errcode":40163}`)
		case "synthetic-large-reply":
			fmt.Fprint(w, strings.Repeat(" ", 9<<10))
		default:
			w.WriteHeader(503)
		}
	}))
	defer upstream.Close()
	f.api.verify = wechatCodeVerifier(upstream.URL, "synthetic-app", "synthetic-secret")
	good := f.wx("/session", `{"schemaVersion":1,"code":"synthetic-code-a"}`, "", 200, "")
	if good.User == nil || !cloudHexToken.MatchString(good.Session.Token) {
		t.Fatal("valid code did not issue an authenticated session")
	}
	f.wx("/session", `{"schemaVersion":1,"code":"synthetic-stale-code"}`, "", 401, "wx_code_invalid")
	f.wx("/session", `{"schemaVersion":1,"code":"synthetic-reused-code"}`, "", 401, "wx_code_invalid")
	f.wx("/session", `{"schemaVersion":1,"code":"synthetic-large-reply"}`, "", 503, "unavailable")
	f.wx("/session", `{"schemaVersion":1,"code":"synthetic-upstream-failure"}`, "", 503, "unavailable")
	f.wx("/session", `{"schemaVersion":1}`, "", 401, "wx_code_invalid")

	// The client can retry a transport-lost save with the same opId.
	const save = `{"schemaVersion":1,"generation":1,"opId":"discarded-response-a","album":{"guide":{"i2":1}}}`
	f.handler.ServeHTTP(httptest.NewRecorder(), f.request("/save", save, good.Session.Token, nil))
	if again := f.wx("/save", save, good.Session.Token, 200, ""); !again.Duplicate || again.Revision != 1 {
		t.Fatal("retry after lost response should return a receipt")
	}
}

func TestCloudConfigMountsRealRoomHandler(t *testing.T) {
	t.Setenv("CLOUD_SAVE_ENABLED", "true")
	t.Setenv("CLOUD_IDENTITY_MODE", "gateway")
	t.Setenv("CLOUD_RELAY_SECRET", testCloudRelay)
	t.Setenv("CLOUD_LINK_PEPPER", "synthetic-local-link-pepper")
	t.Setenv("CLOUD_SESSION_TTL", "168h")
	config, err := LoadCloudConfigFromEnv()
	if err != nil {
		t.Fatal(err)
	}
	f := newCloudHTTPFixture(t)
	r := newRoom()
	r.accounts = f.a
	r.cloud = config
	f.handler = r.handler("")
	req := f.request("/session", `{"schemaVersion":1}`, "", nil)
	req.Header.Set(testOpenHeader, testCloudOpenA)
	created := f.call(req, 200, "")
	var stored string
	if err := f.a.db.QueryRow("SELECT token_hash FROM wechat_sessions WHERE uid=?", created.User.ID).Scan(&stored); err != nil ||
		stored == created.Session.Token || !cloudHexToken.MatchString(stored) {
		t.Fatal("session token was not persisted only as a digest", err)
	}
	var size int
	if err := f.a.db.QueryRow("PRAGMA user_version").Scan(&size); err != nil || size != 2 {
		t.Fatal("room did not mount with SQLite migration v2", err)
	}
}

func TestCloudSQLiteCommitFailure(t *testing.T) {
	f := newCloudHTTPFixture(t)
	a := f.session(testCloudOpenA)
	if _, err := f.a.db.Exec(`CREATE TABLE fail_cloud_commit (
		uid INTEGER REFERENCES accounts(uid) DEFERRABLE INITIALLY DEFERRED
	); CREATE TRIGGER fail_cloud_commit AFTER INSERT ON cloud_ops
		BEGIN INSERT INTO fail_cloud_commit(uid) VALUES(-1); END`); err != nil {
		t.Fatal(err)
	}
	const body = `{"schemaVersion":1,"generation":1,"opId":"commit-failure","album":{"guide":{"b1":9}}}`
	f.wx("/save", body, a.Session.Token, 503, "unavailable")
	if response := f.wx("/save", "", a.Session.Token, 200, ""); response.Revision != 0 || len(response.Album.Guide) != 0 {
		t.Fatal("failed commit left revision or album write")
	}
	var count int
	if err := f.a.db.QueryRow("SELECT count(*) FROM cloud_ops WHERE uid=?", a.User.ID).Scan(&count); err != nil || count != 0 {
		t.Fatal("failed commit left a receipt", err)
	}
}
