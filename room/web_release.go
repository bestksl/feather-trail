package main

import (
	"encoding/json"
	"log"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strings"
	"sync/atomic"
	"time"
)

const refreshMessage = "游戏已更新，请刷新此页后继续。无需清除浏览器数据。"

var webBuildPattern = regexp.MustCompile("^[0-9a-f]{16}$")

// Reopen the published symlink, including on rollback. No disk access on
// the frame path. An absent or broken manifest must never lock players out.
type webRelease struct {
	current atomic.Pointer[string]
}

func (v *webRelease) build() string {
	if b := v.current.Load(); b != nil {
		return *b
	}
	return ""
}

func (v *webRelease) load(path string) {
	var m struct{ Game, Build string }
	data, err := os.ReadFile(path)
	if err != nil || json.Unmarshal(data, &m) != nil || m.Game != "feather-trail" || !webBuildPattern.MatchString(m.Build) {
		if v.current.Swap(nil) != nil {
			log.Print("web release unavailable, pausing version checks")
		}
		return
	}
	if v.build() != m.Build {
		v.current.Store(&m.Build)
		log.Printf("web release %s", m.Build)
	}
}

func (v *webRelease) watch(path string, stop <-chan struct{}) {
	t := time.NewTicker(3 * time.Second)
	defer t.Stop()
	for {
		select {
		case <-stop:
			return
		case <-t.C:
			v.load(path)
		}
	}
}

// A missing version alone does not identify a legacy page. In particular,
// the WeChat gateway shares /live and has no Web build or browser metadata.
func pageVersion(req *http.Request) string {
	ref, err := url.Parse(req.Referer())
	if err != nil || !strings.EqualFold(ref.Host, req.Host) || (ref.Scheme != "https" && ref.Scheme != "http") {
		return ""
	}
	switch ref.Path {
	case "/", "/index.html", "/ai", "/ai/", "/ai/index.html":
		if b := ref.Query().Get("v"); b != "" {
			return b
		}
		if ref.RawQuery != "" || req.Header.Get("Sec-Fetch-Site") == "same-origin" {
			return "legacy"
		}
	}
	return ""
}

func roomVersion(req *http.Request, build string) string {
	if build != "" {
		return build
	}
	if pageVersion(req) != "" {
		return "legacy"
	}
	// Chromium does not consistently send Fetch Metadata or Referer on
	// WebSocket upgrades. The native gateway strips the browser UA too.
	ua := strings.ToLower(req.UserAgent())
	if strings.Contains(ua, "miniprogram") {
		return ""
	}
	browser := strings.HasPrefix(ua, "mozilla/") && (strings.Contains(ua, "applewebkit/") || strings.Contains(ua, "gecko/"))
	if browser || req.Header.Get("Sec-Fetch-Mode") == "websocket" {
		return "legacy"
	}
	return ""
}

func (v *webRelease) outdated(client string) bool {
	current := v.build()
	return current != "" && client != "" && current != client
}

// Old account screens already render a JSON error string. Restrict only
// interactive reads, never login, photos, backups, or progress writes.
func (v *webRelease) requireRefresh(w http.ResponseWriter, req *http.Request) bool {
	if req.Method != "GET" || (req.URL.Path != "/api/rank" && req.URL.Path != "/api/history") {
		return false
	}
	client := req.Header.Get("X-Game-Build")
	if client == "" {
		client = pageVersion(req)
	}
	if !v.outdated(client) {
		return false
	}
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(http.StatusConflict)
	json.NewEncoder(w).Encode(map[string]any{"enabled": true, "code": "update", "error": refreshMessage})
	return true
}
