// Private WeChat Cloud Hosting ingress only. The gateway must strip client
// identity headers and inject the calling app's ID. Never allow public ingress.
package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net"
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
	if os.Getenv("CLOUD_SIMULATE") == "1" {
		h, err := loadCloudRelay(app, true)
		if err != nil {
			log.Fatal(err)
		}
		ln, err := net.Listen("tcp4", "127.0.0.1:"+port)
		if err != nil {
			log.Fatal(err)
		}
		log.Printf("cloud simulation listening on http://%s", ln.Addr())
		s := http.Server{Handler: h, ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 25 * time.Second, MaxHeaderBytes: 16384}
		log.Fatal(s.Serve(ln))
	}
	room, err := url.Parse("https://180.184.86.243:8443/live")
	if err != nil {
		log.Fatal(err)
	}
	h := gateway(app, room)
	if os.Getenv("CLOUD_SAVE_ENABLED") == "true" || os.Getenv("CLOUD_SAVE_ENABLED") == "1" {
		cloud, err := loadCloudRelay(app, false)
		if err != nil {
			log.Fatal(err)
		}
		live := h
		h = http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if strings.HasPrefix(r.URL.Path, cloudPrefix) {
				cloud.ServeHTTP(w, r)
				return
			}
			live.ServeHTTP(w, r)
		})
	}
	s := http.Server{Addr: ":" + port, Handler: h, ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 25 * time.Second, MaxHeaderBytes: 16384}
	log.Fatal(s.ListenAndServe())
}

const (
	cloudPrefix       = "/api/cloud/v1/"
	relaySecretHead   = "X-Cloud-Relay-Secret"
	relayOpenIDHead   = "X-Cloud-Wechat-OpenID"
	cloudMaxBody      = 48 << 10
	cloudRelayTimeout = 6 * time.Second
)

var cloudMethods = map[string]string{
	"session": "POST", "status": "GET", "link/start": "POST", "link/state": "GET",
	"link/final": "POST", "save": "GET POST", "logout": "POST",
}

type cloudRelayConfig struct {
	room                             *url.URL
	app, secret, gatewayOpenIDHeader string
	simulate                         bool
}

func loadCloudRelay(app string, simulate bool) (http.Handler, error) {
	target, err := url.Parse(os.Getenv("CLOUD_ROOM_URL"))
	if err != nil || target.Hostname() == "" || target.Path != "" || target.User != nil ||
		target.RawQuery != "" || target.ForceQuery || target.Fragment != "" {
		return nil, errors.New("CLOUD_ROOM_URL must be an origin URL")
	}
	local := target.Hostname() == "127.0.0.1"
	if (simulate && (!local || target.Scheme != "http")) ||
		(!simulate && target.Scheme != "https" && !(local && target.Scheme == "http")) {
		return nil, errors.New("invalid CLOUD_ROOM_URL scheme or host")
	}
	secret := os.Getenv("CLOUD_RELAY_SECRET")
	if secret == "" {
		return nil, errors.New("CLOUD_RELAY_SECRET required")
	}
	header := http.CanonicalHeaderKey(os.Getenv("CLOUD_GATEWAY_OPENID_HEADER"))
	mode := os.Getenv("CLOUD_IDENTITY_MODE")
	if !simulate && mode != "code2session" &&
		(header == "" || header == http.CanonicalHeaderKey(relayOpenIDHead) || header == relaySecretHead) {
		return nil, errors.New("CLOUD_GATEWAY_OPENID_HEADER must identify the trusted private gateway header")
	}
	if mode == "code2session" {
		header = ""
	}
	return newCloudRelay(cloudRelayConfig{target, app, secret, header, simulate}), nil
}

func newCloudRelay(cfg cloudRelayConfig) http.Handler {
	slots := make(chan struct{}, 12)
	transport := &http.Transport{
		DialContext:         (&net.Dialer{Timeout: 2 * time.Second}).DialContext,
		TLSHandshakeTimeout: 3 * time.Second, ResponseHeaderTimeout: 4 * time.Second,
		MaxIdleConnsPerHost: 12, IdleConnTimeout: 30 * time.Second,
	}
	type relayIdentityKey struct{}
	proxy := &httputil.ReverseProxy{
		Transport: transport,
		Rewrite: func(p *httputil.ProxyRequest) {
			p.SetURL(cfg.room)
			p.Out.Host = cfg.room.Host
			p.Out.Header = make(http.Header)
			for _, name := range []string{"Authorization", "Content-Type"} {
				for _, value := range p.In.Header.Values(name) {
					p.Out.Header.Add(name, value)
				}
			}
			p.Out.Header.Set(relaySecretHead, cfg.secret)
			if openID, _ := p.In.Context().Value(relayIdentityKey{}).(string); openID != "" {
				p.Out.Header.Set(relayOpenIDHead, openID)
			}
		},
		ModifyResponse: func(resp *http.Response) error {
			for name := range resp.Header {
				if strings.HasPrefix(strings.ToLower(name), "access-control-") {
					resp.Header.Del(name)
				}
			}
			resp.Header.Del("Set-Cookie")
			log.Printf("cloud relay route=%s status=%d", strings.TrimPrefix(resp.Request.URL.Path, cloudPrefix), resp.StatusCode)
			return nil
		},
		ErrorHandler: func(w http.ResponseWriter, _ *http.Request, _ error) {
			cloudRelayError(w, 503, "unavailable")
		},
		ErrorLog: log.New(io.Discard, "", 0),
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if cfg.simulate {
			host, _, err := net.SplitHostPort(r.RemoteAddr)
			if err != nil || host != "127.0.0.1" {
				cloudRelayError(w, 403, "forbidden")
				return
			}
			if r.URL.Path == "/healthz" && r.Method == "GET" && r.URL.RawQuery == "" && r.ContentLength == 0 {
				log.Print("cloud relay health status=200")
				w.WriteHeader(200)
				return
			}
		}
		route, prefix := strings.CutPrefix(r.URL.Path, cloudPrefix)
		methods, allowed := cloudMethods[route]
		if !prefix || !allowed || r.URL.RawPath != "" {
			cloudRelayError(w, 404, "not_found")
			return
		}
		if r.Method != methods && !(route == "save" && (r.Method == "GET" || r.Method == "POST")) {
			cloudRelayError(w, 405, "method_not_allowed")
			return
		}
		if (route != "link/state" && r.URL.RawQuery != "") || (r.Method == "GET" && r.ContentLength != 0) {
			cloudRelayError(w, 400, "bad_input")
			return
		}
		ids := r.Header.Values("X-WX-APPID")
		if cfg.app == "" || len(ids) != 1 || ids[0] != cfg.app {
			cloudRelayError(w, 403, "forbidden")
			return
		}
		var openID string
		if cfg.simulate {
			switch singleCloudHeader(r, "X-Cloud-Fixture") {
			case "a":
				openID = "wx_fixture_a"
			case "b":
				openID = "wx_fixture_b"
			default:
				cloudRelayError(w, 403, "forbidden")
				return
			}
		} else if cfg.gatewayOpenIDHeader != "" {
			openID = singleCloudHeader(r, cfg.gatewayOpenIDHeader)
			if openID == "" || len(openID) > 128 {
				cloudRelayError(w, 403, "forbidden")
				return
			}
		}
		select {
		case slots <- struct{}{}:
			defer func() { <-slots }()
		default:
			cloudRelayError(w, 503, "unavailable")
			return
		}
		if r.Method == "POST" {
			// Buffer only up to the body limit before room can begin a write.
			// The deadline also bounds slow uploads into the finite slot pool.
			controller := http.NewResponseController(w)
			_ = controller.SetReadDeadline(time.Now().Add(cloudRelayTimeout))
			defer controller.SetReadDeadline(time.Time{})
			body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, cloudMaxBody))
			var tooLarge *http.MaxBytesError
			switch {
			case errors.As(err, &tooLarge):
				cloudRelayError(w, 413, "payload_too_large")
				return
			case err != nil:
				cloudRelayError(w, 400, "bad_input")
				return
			}
			r.Body = io.NopCloser(bytes.NewReader(body))
			r.ContentLength = int64(len(body))
			r.TransferEncoding = nil
		}
		ctx, cancel := context.WithTimeout(r.Context(), cloudRelayTimeout)
		defer cancel()
		proxy.ServeHTTP(w, r.WithContext(context.WithValue(ctx, relayIdentityKey{}, openID)))
	})
}

func singleCloudHeader(r *http.Request, header string) string {
	if values := r.Header.Values(header); len(values) == 1 {
		return strings.TrimSpace(values[0])
	}
	return ""
}

func cloudRelayError(w http.ResponseWriter, status int, code string) {
	log.Printf("cloud relay status=%d code=%s", status, code)
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "private, no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]any{"enabled": true, "code": code, "error": "云存档请求暂时无法处理。"})
}
