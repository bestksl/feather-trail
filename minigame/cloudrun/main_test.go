package main

import (
	"fmt"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"testing"
)

func TestScope(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Cookie") != "" || r.Header.Get("X-WX-APPID") != "" || r.Header.Get("Authorization") != "" || r.Header.Get("X-WX-OPENID") != "" || r.Header.Get("Origin") != "http://"+r.Host || r.RequestURI != "/live" {
			t.Error("unexpected forwarded request")
		}
		w.WriteHeader(204)
	}))
	defer server.Close()
	u, _ := url.Parse(server.URL + "/live")
	h := gateway("game", u)
	for _, c := range []struct {
		path, app string
		status    int
	}{{"/live", "", 403}, {"/live", "other", 403}, {"/live?token=bad", "game", 400}, {"/api/account", "game", 404}, {"/live", "game", 204}} {
		r := httptest.NewRequest("GET", c.path, nil)
		for k, v := range map[string]string{"Cookie": "bad", "Authorization": "bad", "X-WX-APPID": c.app, "X-WX-OPENID": "private", "Connection": "Upgrade", "Upgrade": "websocket", "Sec-WebSocket-Version": "13", "Sec-Websocket-Key": "123"} {
			r.Header.Set(k, v)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != c.status {
			t.Errorf("%s %d", c.path, w.Code)
		}
	}
}
func TestLocalPair(t *testing.T) {
	origin := os.Getenv("TEST_LOOPBACK")
	if origin == "" {
		t.Skip()
	}
	host, _, err := net.SplitHostPort(origin)
	if err != nil || host != "127.0.0.1" {
		t.Fatal("only loopback tests")
	}
	u, _ := url.Parse("http://" + origin + "/live")
	h := gateway("game", u)
	listener, _ := net.Listen("tcp4", "127.0.0.1:0")
	fmt.Println("relay", listener.Addr())
	http.Serve(listener, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Origin") != "http://"+os.Getenv("TEST_CLIENT") {
			http.Error(w, "origin", 403)
			return
		}
		r.Header.Set("X-WX-APPID", "game")
		h.ServeHTTP(w, r)
	}))
}
