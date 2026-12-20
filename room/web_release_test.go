package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/gorilla/websocket"
)

const webA = "0123456789abcdef"
const webB = "fedcba9876543210"

func publishWeb(t *testing.T, r *room, path, build string) {
	t.Helper()
	raw, _ := json.Marshal(map[string]string{"game": "feather-trail", "build": build})
	if err := os.WriteFile(path, raw, 0600); err != nil {
		t.Fatal(err)
	}
	r.web.load(path)
}
func TestLegacyWebReads(t *testing.T) {
	r := newRoom()
	file := filepath.Join(t.TempDir(), "version.json")
	publishWeb(t, r, file, webA)
	for _, c := range []struct {
		path, ref, build string
		stale            bool
	}{
		{"/api/rank", "https://game/?v=" + webB, "", true},
		{"/api/history", "https://game/?map=woods", "", true},
		{"/api/rank", "https://game/?v=" + webA, "", false},
		{"/api/history", "", "", false},
		{"/api/rank", "https://other/?v=" + webB, "", false},
		{"/api/rank", "https://game/?v=" + webB, webA, false},
		{"/api/history", "", webB, true},
		{"/api/me", "", webB, false},
		{"/api/journal", "", webB, false},
		{"/api/cloud/v1/web/album", "", webB, false},
	} {
		req := httptest.NewRequest("GET", "https://game"+c.path, nil)
		req.Header.Set("Referer", c.ref)
		req.Header.Set("X-Game-Build", c.build)
		rec := httptest.NewRecorder()
		r.handler("").ServeHTTP(rec, req)
		if (rec.Code == 409) != c.stale {
			t.Errorf("%+v: %d", c, rec.Code)
		}
		if c.stale && (!strings.Contains(rec.Body.String(), refreshMessage) || rec.Header().Get("Cache-Control") != "no-store") {
			t.Errorf("missing refresh guidance: %s", rec.Body)
		}
	}
	publishWeb(t, r, file, webB)
	if r.web.outdated(webB) || !r.web.outdated(webA) {
		t.Fatal("switch")
	}
	publishWeb(t, r, file, webA)
	if r.web.outdated(webA) || !r.web.outdated(webB) {
		t.Fatal("rollback")
	}
	publishWeb(t, r, file, "broken")
	if r.web.outdated(webA) {
		t.Fatal("broken manifest locked out clients")
	}
}

func TestLegacyWebSocket(t *testing.T) {
	r := newRoom()
	file := filepath.Join(t.TempDir(), "version.json")
	publishWeb(t, r, file, webA)
	srv := httptest.NewServer(r.handler("../web"))
	defer srv.Close()
	type reply struct{ Type, Code, Message string }
	read := func(ws *websocket.Conn) reply {
		t.Helper()
		ws.SetReadDeadline(time.Now().Add(beat + 2*time.Second))
		var msg reply
		if err := ws.ReadJSON(&msg); err != nil {
			t.Fatal(err)
		}
		return msg
	}
	dial := func(name, build string, browser bool, expected string) *websocket.Conn {
		t.Helper()
		h := http.Header{"Origin": {srv.URL}}
		if browser {
			h.Set("User-Agent", "Mozilla/5.0 AppleWebKit/537.36 Chrome/130 Safari/537.36")
		}
		ws, _, err := websocket.DefaultDialer.Dial("ws"+strings.TrimPrefix(srv.URL, "http")+"/live", h)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { ws.Close() })
		msg := joining(name, -1)
		msg.Build = build
		if err := ws.WriteJSON(msg); err != nil {
			t.Fatal(err)
		}
		got := read(ws)
		if got.Type != expected || expected == "error" && (got.Code != "update" || got.Message != refreshMessage) {
			t.Fatalf("%s got %+v", name, got)
		}
		return ws
	}
	legacy := dial("旧网页", "", true, "welcome")
	dial("旧构建", webB, true, "error")
	web := dial("新网页", webA, true, "welcome")
	dial("微信", "", false, "welcome")
	publishWeb(t, r, file, webB)
	if msg := read(legacy); msg.Type != "notice" || msg.Code != "update" {
		t.Fatal(msg)
	}
	if msg := read(web); msg.Type != "notice" || msg.Code != "update" {
		t.Fatal(msg)
	}
	if err := web.WriteJSON(message{Type: "start", Seconds: 60}); err != nil {
		t.Fatal(err)
	}
	if msg := read(web); msg.Type != "notice" || msg.Message != refreshMessage {
		t.Fatal(msg)
	}
	dial("更新后", webB, true, "welcome")
}
