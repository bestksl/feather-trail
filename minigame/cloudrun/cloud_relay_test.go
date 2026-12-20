package main

import (
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
)

func TestCloudRelayWeChatAllowlist(t *testing.T) {
	origin := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get(relaySecretHead) != "relay-test" || r.Header.Get(relayOpenIDHead) != "wx_fixture_b" ||
			r.Header.Get("Cookie") != "" || r.Header.Get("X-WX-OPENID") != "" ||
			r.Header.Get("X-WX-APPID") != "" || r.Header.Get("X-Cloud-Fixture") != "" ||
			r.Header.Get("Authorization") != "Bearer fixture-token" {
			t.Error("relay forwarded untrusted headers or omitted trusted headers")
		}
		if r.Method == "POST" {
			body, err := io.ReadAll(r.Body)
			if err != nil || string(body) != "{}" {
				t.Error("relay changed POST body")
			}
		}
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Set-Cookie", "must-not-forward=fixture")
		w.WriteHeader(201)
	}))
	defer origin.Close()
	u, err := url.Parse(origin.URL)
	if err != nil {
		t.Fatal(err)
	}
	h := newCloudRelay(cloudRelayConfig{room: u, app: "fixture-app", secret: "relay-test", simulate: true})
	call := func(method, path, app, body string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, path, strings.NewReader(body))
		r.RemoteAddr = "127.0.0.1:1234"
		r.Header.Set("X-WX-APPID", app)
		r.Header.Set("X-Cloud-Fixture", "b")
		r.Header.Set("X-WX-OPENID", "spoof")
		r.Header.Set(relayOpenIDHead, "spoof")
		r.Header.Set(relaySecretHead, "spoof")
		r.Header.Set("Authorization", "Bearer fixture-token")
		r.Header.Set("Cookie", "web=spoof")
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	for _, c := range []struct {
		method, path, app, body string
		status                  int
	}{
		{"GET", "/healthz", "", "", 200},
		{"POST", cloudPrefix + "session", "fixture-app", "{}", 201},
		{"GET", cloudPrefix + "status", "fixture-app", "", 201},
		{"POST", cloudPrefix + "link/start", "fixture-app", "{}", 201},
		{"GET", cloudPrefix + "link/state?challengeId=abc", "fixture-app", "", 201},
		{"POST", cloudPrefix + "link/final", "fixture-app", "{}", 201},
		{"GET", cloudPrefix + "save", "fixture-app", "", 201},
		{"POST", cloudPrefix + "save", "fixture-app", "{}", 201},
		{"POST", cloudPrefix + "logout", "fixture-app", "{}", 201},
		{"GET", cloudPrefix + "web/album", "fixture-app", "", 404},
		{"POST", cloudPrefix + "web/album", "fixture-app", "{}", 404},
		{"POST", cloudPrefix + "link/confirm", "fixture-app", "{}", 404},
		{"POST", cloudPrefix + "link/preview", "fixture-app", "{}", 404},
		{"POST", cloudPrefix + "save", "other-app", "{}", 403},
		{"POST", cloudPrefix + "save", "fixture-app", strings.Repeat("x", cloudMaxBody+1), 413},
	} {
		w := call(c.method, c.path, c.app, c.body)
		if w.Code != c.status || w.Header().Get("Access-Control-Allow-Origin") != "" || w.Header().Get("Set-Cookie") != "" {
			t.Errorf("%s %s got %d want %d", c.method, c.path, w.Code, c.status)
		}
	}
}
