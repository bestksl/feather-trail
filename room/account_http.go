package main

import (
	"database/sql"
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net"
	"net/http"
	"regexp"
	"strings"
	"time"
)

type accountError struct {
	status int
	text   string
}

func (e accountError) Error() string { return e.text }
func badInput(text string) error     { return accountError{400, text} }
func conflict(text string) error     { return accountError{409, text} }

var (
	rateError        = accountError{429, "操作过于频繁，请稍后再试。"}
	credentialsError = accountError{401, "登录名、密码或恢复码不正确。"}
)

type accountInput struct {
	UID         int64  `json:"uid"`
	Login       string `json:"login"`
	Password    string `json:"password"`
	Name        string `json:"name"`
	Public      *bool  `json:"public"`
	JournalRank *bool  `json:"journalRank"`
	Code        string `json:"code"`
	Generation  int64  `json:"generation"`
	Birds       []struct {
		Bird  *int `json:"bird"`
		Score *int `json:"score"`
		Site  int  `json:"site"`
	} `json:"birds"`
}
type attemptWindow struct {
	start    time.Time
	requests int
}

func (a *accounts) allow(key string, limit int) bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	now := time.Now()
	w, found := a.attempts[key]
	if !found && len(a.attempts) >= 4096 {
		for k, window := range a.attempts {
			if now.Sub(window.start) >= time.Minute {
				delete(a.attempts, k)
			}
		}
		if len(a.attempts) >= 4096 {
			return false
		}
	}
	if now.Sub(w.start) >= time.Minute {
		w = attemptWindow{start: now}
	}
	if w.requests >= limit {
		return false
	}
	w.requests++
	a.attempts[key] = w
	return true
}

func (a *accounts) rateLimitReached(key string, limit int) bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	w := a.attempts[key]
	return time.Since(w.start) < time.Minute && w.requests >= limit
}

const (
	publicSession = "__Host-xunyu-session"
	localSession  = "xunyu-local-session"
)

func sessionDigest(r *http.Request) []byte {
	cookieName := publicSession
	if host, _, err := net.SplitHostPort(r.Host); err == nil && (host == "127.0.0.1" || host == "localhost") {
		cookieName = localSession
	}
	c, err := r.Cookie(cookieName)
	if err != nil || len(c.Value) != 64 {
		return nil
	}
	return digest(c.Value)
}
func setAccountCookie(w http.ResponseWriter, token string, local bool) {
	c := http.Cookie{Name: publicSession, Value: token, Path: "/", HttpOnly: true, Secure: !local, SameSite: http.SameSiteLaxMode, MaxAge: int(sessionDuration / time.Second)}
	if local {
		c.Name = localSession
	}
	c.Expires = time.Now().Add(sessionDuration).UTC()
	if token == "" {
		c.Expires = time.Unix(1, 0).UTC()
		c.MaxAge = -1
	}
	http.SetCookie(w, &c)
}
func apiOrigin(req *http.Request, local bool) bool {
	if site := req.Header.Get("Sec-Fetch-Site"); site != "" && site != "same-origin" && site != "none" {
		return false
	}
	if (req.Method == "GET" || req.Method == "HEAD") && len(req.Header.Values("Origin")) == 0 {
		// Same-origin GET requests normally omit Origin. Still check Host,
		// including the development server's loopback-only restriction.
		req = req.Clone(req.Context())
		scheme := "https://"
		if local {
			scheme = "http://"
		}
		req.Header.Set("Origin", scheme+req.Host)
	}
	return checkOrigin(req, local)
}
func (a *accounts) routes(mux *http.ServeMux, local bool) {
	for _, op := range []string{"me", "device", "rank", "history", "register", "login", "recover", "profile", "preferences", "driving", "logout", "journal", "reset", "undo"} {
		method := "POST"
		if op == "me" || op == "rank" || op == "history" {
			method = "GET"
		}
		mux.HandleFunc(method+" /api/"+op, func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/json; charset=utf-8")
			w.Header().Set("X-Content-Type-Options", "nosniff")
			w.Header().Set("Cache-Control", "private, no-store")
			w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
			out, err := a.handleAccount(w, r, local, op)
			if err != nil {
				var response accountError
				if !errors.As(err, &response) {
					response = accountError{503, "账号服务暂时不可用，请稍后再试。"}
				}
				w.WriteHeader(response.status)
				out = map[string]any{"enabled": true, "error": response.text}
			}
			json.NewEncoder(w).Encode(out)
		})
	}
}
func accountRequestIP(r *http.Request, local bool) string {
	ip, _, _ := net.SplitHostPort(r.RemoteAddr)
	// The server listens on loopback. Production proxies must *replace*
	// X-Real-IP with their peer address rather than trusting forwarded input.
	if !local && net.ParseIP(ip).IsLoopback() {
		if forwarded := net.ParseIP(r.Header.Get("X-Real-IP")); forwarded != nil {
			ip = forwarded.String()
		}
	}
	return ip
}

func (a *accounts) handleAccount(w http.ResponseWriter, r *http.Request, local bool, op string) (any, error) {
	if !apiOrigin(r, local) {
		return nil, accountError{403, "请从游戏首页操作。"}
	}
	ip := accountRequestIP(r, local)
	var in accountInput
	var device deviceRequest
	var permit permitRequest
	var preferenceFields map[string]json.RawMessage
	if r.Method == "POST" {
		kind, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
		if kind != "application/json" {
			return nil, accountError{415, "请求格式不正确。"}
		}
		if !a.allow("post:"+ip, 600) {
			return nil, rateError
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 48<<10))
		dec.DisallowUnknownFields()
		var payload any = &in
		if op == "device" {
			payload = &device
		}
		if op == "driving" {
			payload = &permit
		}
		if op == "preferences" {
			payload = &preferenceFields
		}
		if err := dec.Decode(payload); err != nil || dec.Decode(new(any)) != io.EOF {
			return nil, badInput("请检查提交的内容或大小。")
		}
		if op == "preferences" && json.Unmarshal(preferenceFields["uid"], &in.UID) != nil {
			return nil, badInput("缺少有效的用户 ID。")
		}
		if op == "driving" {
			in.UID = permit.UID
		}
		in.Login = strings.TrimSpace(in.Login)
		in.Name = strings.TrimSpace(in.Name)
	}
	old := sessionDigest(r)
	auth := op == "login" || op == "register" || op == "recover"
	var c credential
	var err error
	if auth {
		if !a.allow("auth:"+ip, 36) || (loginPattern.MatchString(in.Login) && !a.allow("name:"+strings.ToLower(in.Login), 12)) {
			return nil, rateError
		}
		c, err = a.prepareCredential(op, in)
		if err != nil {
			return nil, err
		}
	}
	tx, err := a.db.BeginTx(r.Context(), nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	switch op {
	case "device":
		if !a.allow("device:"+ip, 120) {
			return nil, rateError
		}
		return resumeDevice(tx, w, old, device, local)
	case "me":
		state, err := snapshot(tx, old)
		if err != nil || state.User == nil {
			return state, err
		}
		// Refresh at most once per week. Never renew an expired token
		// or create a new session from a cached browser identity.
		now := time.Now()
		var expires int64
		if err := tx.QueryRow("SELECT s.expires,d.public_key FROM sessions s LEFT JOIN session_devices d USING(token) WHERE s.token=?", old).Scan(&expires, &state.DeviceKey); err != nil {
			return nil, err
		}
		if expires > now.Add(renewalWindow).Unix() {
			return state, nil
		}
		res, err := tx.Exec("UPDATE sessions SET expires=? WHERE token=? AND uid=? AND expires>? AND expires<=?", now.Add(sessionDuration).Unix(), old, state.User.ID, now.Unix(), now.Add(renewalWindow).Unix())
		if err != nil {
			return nil, err
		}
		n, err := res.RowsAffected()
		if err != nil {
			return nil, err
		}
		if n == 1 {
			name := publicSession
			if local {
				name = localSession
			}
			cookie, err := r.Cookie(name)
			if err != nil {
				return nil, err
			}
			if err = tx.Commit(); err != nil {
				return nil, err
			}
			setAccountCookie(w, cookie.Value, local)
		}
		return state, nil
	case "rank":
		return boardFor(tx, old, r.URL.Query().Get("board") == "journal")
	}
	u, err := accountFor(tx, old)
	if err != nil {
		return nil, err
	}
	var token string
	if auth {
		if u != nil {
			return nil, conflict("登录状态已变化，请刷新页面。")
		}
		token, err = a.newSession(tx, op, in, c)
		if err != nil {
			return nil, err
		}
		old = digest(token)
	} else {
		if u == nil {
			return nil, accountError{401, "登录已过期，请重新登录。"}
		}
		if op == "history" {
			return historyFor(tx, u.ID)
		}
		if in.UID != u.ID {
			return nil, conflict("账号已切换，请刷新页面。")
		}
		switch op {
		case "driving":
			return driverPermit(tx, permit, time.Now().UnixMilli())
		case "logout":
			_, err = tx.Exec("DELETE FROM sessions WHERE token=?", old)
			old = nil
		case "profile":
			if in.Name == "" && (in.Public != nil || in.JournalRank != nil) {
				in.Name = u.Name
			}
			if !namePattern.MatchString(in.Name) {
				return nil, badInput(reasons["name"])
			}
			if in.Public != nil {
				u.Public = *in.Public
			}
			_, err = tx.Exec("UPDATE accounts SET nickname=?,listed=? WHERE uid=?", in.Name, u.Public, u.ID)
			// Omitted by older clients and unrelated profile edits.
			if err == nil && in.JournalRank != nil {
				if *in.JournalRank {
					_, err = tx.Exec("INSERT OR IGNORE INTO journal_rank_opt_in(uid) VALUES(?)", u.ID)
				} else {
					_, err = tx.Exec("DELETE FROM journal_rank_opt_in WHERE uid=?", u.ID)
				}
			}
		case "preferences":
			err = updatePreferences(tx, u.ID, preferenceFields)
		case "journal", "reset", "undo":
			if in.Generation != u.Generation {
				return nil, conflict("图鉴轮次已变化，请刷新后重新确认。")
			}
			switch op {
			case "journal":
				err = mergeJournal(tx, u.ID, in)
			case "reset":
				err = resetJournal(tx, u)
			case "undo":
				if !u.CanUndo {
					return nil, conflict("没有可恢复的上一轮图鉴，请刷新。")
				}
				err = undoJournal(tx, u.ID)
			}
		}
		if err != nil {
			return nil, err
		}
		switch op {
		case "journal", "preferences", "reset", "undo":
			if !a.webOnly {
				if _, err = BumpCloudRevision(tx, u.ID, time.Now().Unix()); err != nil {
					return nil, err
				}
			}
		}
	}
	out, err := snapshot(tx, old)
	if err != nil {
		return nil, err
	}
	if err := tx.Commit(); err != nil {
		return nil, err
	}
	if auth || op == "logout" {
		setAccountCookie(w, token, local)
	}
	out.Code = c.code
	return out, nil
}

var equipmentID = regexp.MustCompile(`^[A-Za-z0-9_-]{1,48}$`)

// Each update contains a uid and exactly one complete group. Changing a skin
// on one device must never revert a camera selected on another.
func updatePreferences(tx *sql.Tx, uid int64, fields map[string]json.RawMessage) error {
	var p accountPreferences
	if len(fields) == 2 && json.Unmarshal(fields["skin"], &p.Skin) == nil && skins[p.Skin] {
		_, err := tx.Exec("UPDATE account_preferences SET skin=? WHERE uid=?", p.Skin, uid)
		return err
	}
	if len(fields) == 4 &&
		json.Unmarshal(fields["body"], &p.Body) == nil && equipmentID.MatchString(p.Body) &&
		json.Unmarshal(fields["optic"], &p.Optic) == nil && equipmentID.MatchString(p.Optic) &&
		json.Unmarshal(fields["sight"], &p.Sight) == nil && (p.Sight == "evf" || p.Sight == "dot") {
		_, err := tx.Exec("UPDATE account_preferences SET body=?,optic=?,sight=? WHERE uid=?", p.Body, p.Optic, p.Sight, uid)
		return err
	}
	return badInput("请单独选择有效的皮肤或完整的器材组合。")
}

const journalConflict = `
   ON CONFLICT(uid,bird) DO UPDATE SET score=max(journal.score,excluded.score),
   site=journal.site | excluded.site
   WHERE excluded.score>journal.score OR (journal.site | excluded.site)!=journal.site`

// All steps, including replacing an older backup, commit with the new snapshot.
func resetJournal(tx *sql.Tx, u *accountUser) error {
	if _, err := tx.Exec("DELETE FROM journal_resets WHERE uid=?", u.ID); err != nil {
		return err
	}
	if _, err := tx.Exec("INSERT INTO journal_resets(uid,generation) VALUES(?,?)", u.ID, u.Generation+1); err != nil {
		return err
	}
	if _, err := tx.Exec(`INSERT INTO journal_backup(uid,bird,score,site)
 SELECT uid,bird,score,site FROM journal WHERE uid=?`, u.ID); err != nil {
		return err
	}
	if _, err := tx.Exec("DELETE FROM journal WHERE uid=?", u.ID); err != nil {
		return err
	}
	_, err := tx.Exec("UPDATE accounts SET generation=generation+1 WHERE uid=?", u.ID)
	return err
}

// Do not rewind generation: pre-reset tabs must remain unable to upload.
func undoJournal(tx *sql.Tx, uid int64) error {
	if _, err := tx.Exec(`INSERT INTO journal(uid,bird,score,site)
 SELECT uid,bird,score,site FROM journal_backup WHERE uid=?`+journalConflict, uid); err != nil {
		return err
	}
	_, err := tx.Exec("DELETE FROM journal_resets WHERE uid=?", uid)
	return err
}

func mergeJournal(tx *sql.Tx, uid int64, in accountInput) error {
	if len(in.Birds) > speciesCount {
		return badInput("一次最多合并 420 种鸟。")
	}
	stmt, err := tx.Prepare(`INSERT INTO journal(uid,bird,score,site) VALUES(?,?,?,?)` + journalConflict)
	if err != nil {
		return err
	}
	defer stmt.Close()
	for _, b := range in.Birds {
		if b.Bird == nil || *b.Bird < 0 || *b.Bird >= speciesCount || b.Score == nil || *b.Score < 0 || *b.Score > 100 || b.Site < 0 || b.Site > 7 {
			return badInput("图鉴记录无效，未合并。")
		}
		if _, err := stmt.Exec(uid, *b.Bird, *b.Score, b.Site); err != nil {
			return err
		}
	}
	return nil
}
