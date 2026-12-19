// Private WeChat Cloud Hosting ingress only. The gateway must strip client
// identity headers and inject the calling app's ID. Never allow public ingress.
package main

import (
	"log"
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"strings"
	"time"
)

func gateway(app string, room *url.URL) http.Handler {
	slots := make(chan struct{}, 12)
	proxy := &httputil.ReverseProxy{
		Transport: &http.Transport{TLSHandshakeTimeout: 6 * time.Second, ResponseHeaderTimeout: 7 * time.Second},
		Rewrite: func(p *httputil.ProxyRequest) {
			// Only the handshake crosses the boundary. No session cookies, OAuth
			// tokens, IP addresses or WeChat identity are forwarded to the game.
			p.Out.URL = room
			p.Out.Host = room.Host
			h := make(http.Header)
			for _, k := range []string{"Sec-Websocket-Version", "Sec-Websocket-Key"} {
				h.Set(k, p.In.Header.Get(k))
			}
			h.Set("Origin", room.Scheme+"://"+room.Host)
			h.Set("Connection", "Upgrade")
			h.Set("Upgrade", "websocket")
			p.Out.Header = h
			p.Out.Body = nil
			p.Out.ContentLength = 0
		},
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != "GET" || r.URL.RawQuery != "" || r.ContentLength != 0 || len(r.TransferEncoding) > 0 {
			http.Error(w, "bad request", 400)
			return
		}
		if r.URL.Path == "/healthz" {
			w.WriteHeader(200)
			return
		}
		if r.URL.Path != "/live" {
			http.NotFound(w, r)
			return
		}
		ids := r.Header.Values("X-WX-APPID")
		if app == "" || len(ids) != 1 || ids[0] != app {
			http.Error(w, "wrong application", 403)
			return
		}
		if !strings.EqualFold(r.Header.Get("Upgrade"), "websocket") || r.Header.Get("Sec-WebSocket-Version") != "13" || r.Header.Get("Sec-WebSocket-Key") == "" {
			http.Error(w, "websocket required", 426)
			return
		}
		select {
		case slots <- struct{}{}:
			defer func() { <-slots }()
		default:
			http.Error(w, "busy", 503)
			return
		}
		proxy.ServeHTTP(w, r)
	})
}
func main() {
	app := os.Getenv("WX_APPID")
	if app == "" {
		log.Fatal("WX_APPID required")
	}
	port := os.Getenv("PORT")
	if port == "" {
		port = "80"
	}
	room, err := url.Parse("https://180.184.86.243:8443/live")
	if err != nil {
		log.Fatal(err)
	}
	s := http.Server{Addr: ":" + port, Handler: gateway(app, room), ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 25 * time.Second, MaxHeaderBytes: 16384}
	log.Fatal(s.ListenAndServe())
}
