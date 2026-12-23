package main

import (
	"bytes"
	"context"
	"crypto/subtle"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode"
)

const (
	cloudPrefix        = "/api/cloud/v1"
	cloudSchemaVersion = 1
	cloudProvider      = "wechat"
	cloudBodyLimit     = 48 << 10
	cloudLinkTTL       = 5 * time.Minute
)

type cloudAPI struct {
	accounts *accounts
	config   CloudConfig
	local    bool
	now      func() time.Time
	verify   func(context.Context, string) (string, error)
}

func newCloudAPI(a *accounts, cfg CloudConfig, local bool) *cloudAPI {
	h := &cloudAPI{accounts: a, config: cfg, local: local, now: time.Now}
	h.verify = wechatCodeVerifier("https://api.weixin.qq.com/sns/jscode2session", cfg.WXAppID, cfg.WXSecret)
	return h
}

type cloudError struct {
	accountError
	code    string
	version *cloudVersions
}

func cloudFailure(status int, code, message string) cloudError {
	return cloudError{accountError: accountError{status, message}, code: code}
}

var (
	cloudDisabled         = cloudFailure(503, "cloud_disabled", "云存档暂未开放。")
	cloudUnavailable      = cloudFailure(503, "unavailable", "云存档暂时不可用，请稍后再试。")
	cloudBadInput         = cloudFailure(400, "bad_input", "请检查提交的内容。")
	cloudSchemaMismatch   = cloudFailure(400, "schema_version_mismatch", "云存档协议版本不匹配。")
	cloudUnauthenticated  = cloudFailure(401, "unauthenticated", "登录已过期，请重新登录。")
	cloudWXCodeInvalid    = cloudFailure(401, "wx_code_invalid", "微信登录凭证已失效，请重新登录。")
	cloudForbidden        = cloudFailure(403, "forbidden", "请从可信入口操作。")
	cloudRateLimited      = cloudFailure(429, "rate_limited", rateError.text)
	cloudChallengeMissing = cloudFailure(404, "challenge_not_found", "绑定码不存在。")
	cloudNotFound         = cloudFailure(404, "not_found", "找不到请求的内容。")
	cloudChallengeUsed    = cloudFailure(409, "challenge_used", "绑定码已使用或取消。")
	cloudHasData          = cloudFailure(409, "wechat_account_has_data", "微信账号已有云存档，无法绑定。")
	cloudAccountChanged   = cloudFailure(409, "account_changed", "账号已切换，请刷新页面。")
)

type cloudResponse struct {
	Enabled       bool `json:"enabled"`
	SchemaVersion int  `json:"schemaVersion"`
}

var cloudOK = cloudResponse{Enabled: true, SchemaVersion: cloudSchemaVersion}

type cloudVersions struct {
	Revision   int64 `json:"revision"`
	Generation int64 `json:"generation"`
}

type cloudAccount struct {
	cloudResponse
	cloudVersions
	User *cloudPublicUser `json:"user"`
}

type cloudTicket struct {
	Token     string `json:"token"`
	ExpiresAt int64  `json:"expiresAt"`
}

type cloudSessionResponse struct {
	cloudAccount
	Session     cloudTicket         `json:"session"`
	Preferences *accountPreferences `json:"preferences,omitempty"`
	State       string              `json:"state,omitempty"`
}

type cloudRoute struct {
	method string
	web    bool
	limit  int
}

var cloudRoutes = map[string]cloudRoute{
	"/session":      {method: "POST"},
	"/status":       {method: "GET"},
	"/link/start":   {method: "POST", limit: 10},
	"/link/state":   {method: "GET", limit: 120},
	"/link/preview": {method: "POST", web: true, limit: 30},
	"/link/confirm": {method: "POST", web: true, limit: 20},
	"/link/final":   {method: "POST", limit: 20},
	"/save":         {method: "GET, POST", limit: 120},
	"/logout":       {method: "POST", limit: 30},
	"/web/album":    {method: "GET, POST", web: true, limit: 120},
}

func (h *cloudAPI) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "private, no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Del("Access-Control-Allow-Origin")

	out, err := h.handle(w, r)
	if err != nil {
		var response cloudError
		var validation accountError
		switch {
		case errors.As(err, &response):
		case errors.As(err, &validation) && validation.status == 400:
			response = cloudFailure(400, "bad_input", validation.text)
		default:
			response = cloudUnavailable
		}
		if response.status == http.StatusTooManyRequests {
			w.Header().Set("Retry-After", "60")
		}
		w.WriteHeader(response.status)
		out = struct {
			Enabled bool   `json:"enabled"`
			Error   string `json:"error"`
			Code    string `json:"code"`
			*cloudVersions
		}{response.code != "cloud_disabled", response.text, response.code, response.version}
	}
	_ = json.NewEncoder(w).Encode(out)
}

type cloudRequestSchema struct {
	SchemaVersion *int `json:"schemaVersion"`
}

type cloudLinkInput struct {
	cloudRequestSchema
	Code string `json:"code"`
}

type cloudFinalInput struct {
	cloudRequestSchema
	ChallengeID string `json:"challengeId"`
}

type cloudSessionInput struct {
	cloudRequestSchema
	Code json.RawMessage `json:"code"`
}

var (
	cloudHexToken = regexp.MustCompile(`^[a-f0-9]{64}$`)
	cloudHexID    = regexp.MustCompile(`^[a-f0-9]{32}$`)
	wxLoginCode   = regexp.MustCompile(`^[A-Za-z0-9_-]{1,128}$`)
)

type cloudRequest struct {
	openID, challengeID, codeHash string
	write                         *cloudWriteRequest
}

func (h *cloudAPI) handle(w http.ResponseWriter, r *http.Request) (any, error) {
	path := strings.TrimPrefix(r.URL.Path, cloudPrefix)
	route, ok := cloudRoutes[path]
	if !ok {
		return nil, cloudNotFound
	}
	if route.method != r.Method && !(route.method == "GET, POST" && (r.Method == "GET" || r.Method == "POST")) {
		w.Header().Set("Allow", route.method)
		return nil, cloudFailure(405, "method_not_allowed", "请求方法不正确。")
	}
	if h.accounts == nil || !h.config.Enabled {
		if path == "/status" {
			return map[string]any{"enabled": false, "error": cloudDisabled.text}, nil
		}
		return nil, cloudDisabled
	}
	if route.web {
		if !apiOrigin(r, h.local) {
			return nil, cloudForbidden
		}
	} else if !h.trustedRelay(r) {
		return nil, cloudForbidden
	}

	input, err := h.readRequest(w, r, path, route)
	if err != nil {
		return nil, err
	}
	if path == "/session" {
		return h.transact(r.Context(), func(tx *sql.Tx, now int64) (any, error) {
			return h.startSession(tx, input.openID, now)
		})
	}
	if path == "/status" && len(r.Header.Values("Authorization")) == 0 {
		return struct {
			cloudResponse
			Authenticated bool `json:"authenticated"`
		}{cloudOK, false}, nil
	}

	credential, err := cloudCredentialFor(r, route.web)
	if err != nil {
		return nil, err
	}
	if route.limit > 0 {
		// Resolve the UID for rate limiting before opening the operation's
		// transaction. Recheck the credential there in case of revocation.
		tx, err := h.accounts.db.BeginTx(r.Context(), nil)
		if err != nil {
			return nil, err
		}
		identity, err := credential.authenticate(tx, h.now().Unix())
		_ = tx.Rollback()
		if err != nil {
			return nil, err
		}
		key := "cloud-" + strings.ReplaceAll(strings.TrimPrefix(path, "/"), "/", "-")
		if !h.accounts.allow(key+":"+strconv.FormatInt(identity.uid(), 10), route.limit) {
			return nil, cloudRateLimited
		}
	}
	return h.transact(r.Context(), func(tx *sql.Tx, now int64) (any, error) {
		identity, err := credential.authenticate(tx, now)
		if err != nil {
			return nil, err
		}
		return h.perform(tx, now, path, identity, input)
	})
}

func (h *cloudAPI) readRequest(w http.ResponseWriter, r *http.Request, path string, route cloudRoute) (cloudRequest, error) {
	var input cloudRequest
	if path == "/link/state" {
		values, err := url.ParseQuery(r.URL.RawQuery)
		ids := values["challengeId"]
		if err != nil || len(values) != 1 || len(ids) != 1 || !cloudHexID.MatchString(ids[0]) {
			return input, cloudBadInput
		}
		input.challengeID = ids[0]
		return input, nil
	}
	if r.URL.RawQuery != "" {
		return input, cloudBadInput
	}
	if r.Method == "GET" {
		return input, nil
	}
	switch path {
	case "/save", "/web/album":
		write, err := readCloudWrite(w, r, route.web)
		input.write = write
		return input, err
	case "/session":
		var body cloudSessionInput
		if err := decodeCloudJSON(w, r, &body, &body.cloudRequestSchema, false); err != nil {
			return input, err
		}
		openID, err := h.verifyIdentity(r, body.Code)
		input.openID = openID
		return input, err
	case "/link/preview", "/link/confirm":
		var body cloudLinkInput
		if err := decodeCloudJSON(w, r, &body, &body.cloudRequestSchema, false); err != nil {
			return input, err
		}
		if len(h.config.LinkPepper) == 0 {
			return input, cloudUnavailable
		}
		hashed, err := HashLinkCode(h.config.LinkPepper, body.Code)
		if err != nil {
			return input, cloudBadInput
		}
		input.codeHash = hashed
	case "/link/final":
		var body cloudFinalInput
		if err := decodeCloudJSON(w, r, &body, &body.cloudRequestSchema, false); err != nil {
			return input, err
		}
		if !cloudHexID.MatchString(body.ChallengeID) {
			return input, cloudBadInput
		}
		input.challengeID = body.ChallengeID
	case "/link/start", "/logout":
		var body cloudRequestSchema
		if err := decodeCloudJSON(w, r, &body, &body, false); err != nil {
			return input, err
		}
		if path == "/link/start" {
			if len(h.config.LinkPepper) == 0 {
				return input, cloudUnavailable
			}
			if !h.accounts.allow("cloud-link-start-ip:"+accountRequestIP(r, h.local), 20) {
				return input, cloudRateLimited
			}
		}
	}
	return input, nil
}

func decodeCloudJSON(w http.ResponseWriter, r *http.Request, dst any, schema *cloudRequestSchema, rejectNull bool) error {
	kind, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if err != nil || kind != "application/json" {
		return cloudFailure(415, "bad_content_type", "请求格式不正确。")
	}
	reader := http.MaxBytesReader(w, r.Body, cloudBodyLimit)
	defer reader.Close()
	body, err := io.ReadAll(reader)
	var sizeErr *http.MaxBytesError
	if errors.As(err, &sizeErr) {
		return cloudFailure(413, "payload_too_large", "提交内容超过大小限制。")
	}
	if err != nil {
		return cloudBadInput
	}
	body = bytes.TrimSpace(body)
	if len(body) == 0 || body[0] != '{' {
		return cloudBadInput
	}
	dec := json.NewDecoder(bytes.NewReader(body))
	dec.DisallowUnknownFields()
	err = dec.Decode(dst)
	var typeErr *json.UnmarshalTypeError
	if errors.As(err, &typeErr) && strings.EqualFold(typeErr.Field, "schemaVersion") {
		return cloudSchemaMismatch
	}
	if err != nil || dec.Decode(new(any)) != io.EOF {
		return cloudBadInput
	}
	if schema.SchemaVersion == nil || *schema.SchemaVersion != cloudSchemaVersion {
		return cloudSchemaMismatch
	}
	if rejectNull {
		// Go decodes null into zero values for scalar map and slice elements.
		// A save section may be omitted, but its contents must be typed JSON.
		tokens := json.NewDecoder(bytes.NewReader(body))
		for token, err := tokens.Token(); err == nil; token, err = tokens.Token() {
			if token == nil {
				return cloudBadInput
			}
		}
	}
	return nil
}

type cloudCredential struct {
	webDigest []byte
	tokenHash string
}

type cloudIdentity struct {
	web     *accountUser
	session *WechatSession
}

func (i cloudIdentity) uid() int64 {
	if i.web != nil {
		return i.web.ID
	}
	return i.session.UID
}

func cloudCredentialFor(r *http.Request, web bool) (cloudCredential, error) {
	if web {
		if hash := sessionDigest(r); len(hash) > 0 {
			return cloudCredential{webDigest: hash}, nil
		}
	} else if values := r.Header.Values("Authorization"); len(values) == 1 {
		scheme, token, ok := strings.Cut(values[0], " ")
		if ok && strings.EqualFold(scheme, "Bearer") && cloudHexToken.MatchString(token) {
			return cloudCredential{tokenHash: hex.EncodeToString(digest(token))}, nil
		}
	}
	return cloudCredential{}, cloudUnauthenticated
}

func (c cloudCredential) authenticate(tx *sql.Tx, now int64) (cloudIdentity, error) {
	var identity cloudIdentity
	if len(c.webDigest) > 0 {
		web, err := accountFor(tx, c.webDigest)
		if err != nil {
			return identity, err
		}
		if web == nil {
			return identity, cloudUnauthenticated
		}
		identity.web = web
		return identity, nil
	}
	session, err := GetWechatSession(tx, c.tokenHash, now)
	switch {
	case errors.Is(err, ErrCloudExpired):
		return identity, cloudFailure(401, "session_expired", "云会话已过期，请重新登录。")
	case errors.Is(err, ErrCloudRevoked):
		return identity, cloudFailure(401, "session_revoked", "云会话已撤销，请重新登录。")
	case err != nil:
		return identity, err
	case session == nil:
		return identity, cloudUnauthenticated
	}
	identity.session = session
	return identity, nil
}

func (h *cloudAPI) trustedRelay(r *http.Request) bool {
	values := r.Header.Values(h.config.RelayHeader)
	return h.config.RelaySecret != "" && len(values) == 1 &&
		subtle.ConstantTimeCompare(digest(values[0]), digest(h.config.RelaySecret)) == 1
}

func validWechatOpenID(openID string) bool {
	return len(openID) > 0 && len(openID) <= 128 &&
		strings.IndexFunc(openID, func(r rune) bool {
			return r == ',' || unicode.IsSpace(r) || unicode.IsControl(r)
		}) < 0
}

func (h *cloudAPI) verifyIdentity(r *http.Request, raw json.RawMessage) (string, error) {
	ip := accountRequestIP(r, h.local)
	if !h.accounts.allow("cloud-session:"+ip, 30) {
		return "", cloudRateLimited
	}
	switch h.config.IdentityMode {
	case "gateway":
		values := r.Header.Values(h.config.OpenIDHeader)
		if len(values) != 1 || !validWechatOpenID(values[0]) {
			return "", cloudForbidden
		}
		return values[0], nil
	case "code2session":
		// Check the failure window before calling the upstream. Count only
		// failures so successful sign-ins still use the 30/minute window.
		if h.accounts.rateLimitReached("cloud-session-fail:"+ip, 20) {
			return "", cloudRateLimited
		}
		var code string
		if json.Unmarshal(raw, &code) != nil || !wxLoginCode.MatchString(code) {
			h.accounts.allow("cloud-session-fail:"+ip, 20)
			return "", cloudWXCodeInvalid
		}
		ctx, cancel := context.WithTimeout(r.Context(), 4*time.Second)
		defer cancel()
		openID, err := h.verify(ctx, code)
		if err != nil || !validWechatOpenID(openID) {
			if !h.accounts.allow("cloud-session-fail:"+ip, 20) {
				return "", cloudRateLimited
			}
			if errors.Is(err, cloudWXCodeInvalid) {
				return "", cloudWXCodeInvalid
			}
			return "", cloudUnavailable
		}
		return openID, nil
	default:
		return "", cloudUnavailable
	}
}

func wechatCodeVerifier(endpoint, appID, secret string) func(context.Context, string) (string, error) {
	client := &http.Client{
		Timeout:       4 * time.Second,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}
	return func(ctx context.Context, code string) (string, error) {
		if appID == "" || secret == "" {
			return "", cloudUnavailable
		}
		query := url.Values{"appid": {appID}, "secret": {secret}, "js_code": {code}, "grant_type": {"authorization_code"}}
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint+"?"+query.Encode(), nil)
		if err != nil {
			return "", cloudUnavailable
		}
		res, err := client.Do(req)
		if err != nil {
			return "", cloudUnavailable
		}
		defer res.Body.Close()
		if res.StatusCode != http.StatusOK {
			return "", cloudUnavailable
		}
		const maxResponse = 8 << 10
		body, err := io.ReadAll(io.LimitReader(res.Body, maxResponse+1))
		var reply struct {
			OpenID string `json:"openid"`
			Code   int    `json:"errcode"`
		}
		if err != nil || len(body) > maxResponse || json.Unmarshal(body, &reply) != nil {
			return "", cloudUnavailable
		}
		switch reply.Code {
		case 0:
			if validWechatOpenID(reply.OpenID) {
				return reply.OpenID, nil
			}
		case 40029, 40163:
			return "", cloudWXCodeInvalid
		}
		return "", cloudUnavailable
	}
}

func (h *cloudAPI) transact(ctx context.Context, run func(*sql.Tx, int64) (any, error)) (any, error) {
	tx, err := h.accounts.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	out, err := run(tx, h.now().Unix())
	if err != nil {
		return nil, err
	}
	if err := tx.Commit(); err != nil {
		return nil, err
	}
	return out, nil
}

func cloudAccountFor(tx *sql.Tx, uid int64) (cloudAccount, accountPreferences, error) {
	u, err := AccountByUID(tx, uid)
	if err != nil {
		return cloudAccount{}, accountPreferences{}, err
	}
	if u == nil {
		return cloudAccount{}, accountPreferences{}, ErrCloudNotFound
	}
	revision, _, err := GetCloudRevision(tx, uid)
	return cloudAccount{
		cloudResponse: cloudOK,
		cloudVersions: cloudVersions{revision.Revision, revision.Generation},
		User:          &cloudPublicUser{ID: u.ID, Name: u.Name, AlbumKey: u.AlbumKey},
	}, u.Preferences, err
}

func (h *cloudAPI) issueSession(tx *sql.Tx, uid int64, openID string, now int64) (cloudTicket, error) {
	random, err := randomBytes(32)
	if err != nil {
		return cloudTicket{}, err
	}
	token := hex.EncodeToString(random)
	expiresAt := time.Unix(now, 0).Add(h.config.SessionTTL).Unix()
	err = CreateWechatSession(tx, uid, cloudProvider, openID, hex.EncodeToString(digest(token)), now, expiresAt)
	return cloudTicket{Token: token, ExpiresAt: expiresAt}, err
}

func (h *cloudAPI) startSession(tx *sql.Tx, openID string, now int64) (cloudSessionResponse, error) {
	uid, _, _, err := EnsureWechatAccount(tx, cloudProvider, openID, now)
	if err != nil {
		return cloudSessionResponse{}, err
	}
	account, prefs, err := cloudAccountFor(tx, uid)
	if err != nil {
		return cloudSessionResponse{}, err
	}
	ticket, err := h.issueSession(tx, uid, openID, now)
	return cloudSessionResponse{cloudAccount: account, Session: ticket, Preferences: &prefs}, err
}

func (h *cloudAPI) perform(tx *sql.Tx, now int64, path string, identity cloudIdentity, input cloudRequest) (any, error) {
	uid := identity.uid()
	switch path {
	case "/status":
		account, _, err := cloudAccountFor(tx, uid)
		return struct {
			cloudAccount
			Authenticated bool `json:"authenticated"`
		}{account, true}, err
	case "/save", "/web/album":
		if input.write != nil {
			if input.write.UID != nil && *input.write.UID != uid {
				return nil, cloudAccountChanged
			}
			return applyCloudWrite(tx, uid, now, *input.write)
		}
		snapshot, err := LoadCloudSnapshot(tx, uid)
		if err != nil || path == "/save" {
			return snapshot, err
		}
		return struct {
			cloudResponse
			cloudVersions
			User  cloudUIDOnly    `json:"user"`
			Album json.RawMessage `json:"album"`
		}{cloudOK, cloudVersions{snapshot.Revision, snapshot.Generation}, cloudUIDOnly{uid}, snapshot.Album}, nil
	case "/logout":
		return cloudOK, RevokeWechatSession(tx, identity.session.TokenHash, now)
	case "/link/start":
		return h.startLink(tx, identity.session, now)
	case "/link/state":
		return getCloudLinkState(tx, identity.session.OpenID, input.challengeID, now)
	case "/link/preview":
		return previewCloudLink(tx, identity.web, input.codeHash, now)
	case "/link/confirm":
		challenge, err := ConfirmWechatLinkChallengeByCode(tx, input.codeHash, uid, now)
		if err != nil {
			return nil, cloudLinkFailure(err)
		}
		return cloudLinkFor(challenge, identity.web), nil
	case "/link/final":
		return h.finalizeLink(tx, identity.session, input.challengeID, now)
	}
	return nil, cloudNotFound
}

type cloudUIDOnly struct {
	ID int64 `json:"id"`
}

type cloudLinkState struct {
	cloudResponse
	State     string `json:"state"`
	ExpiresAt int64  `json:"expiresAt"`
}

type cloudLinkView struct {
	cloudLinkState
	Wechat struct {
		Provider   string `json:"provider"`
		OpenIDHint string `json:"openidHint"`
	} `json:"wechat"`
	Target struct {
		ID   int64  `json:"id"`
		Name string `json:"name"`
	} `json:"target"`
	CanLink *bool  `json:"canLink,omitempty"`
	Reason  string `json:"reason,omitempty"`
}

func (h *cloudAPI) startLink(tx *sql.Tx, session *WechatSession, now int64) (any, error) {
	hasData, err := AccountHasCloudData(tx, session.UID)
	if err != nil {
		return nil, err
	}
	if hasData {
		return nil, cloudHasData
	}
	const ttl = int64(cloudLinkTTL / time.Second)
	for attempt := 0; attempt < 3; attempt++ {
		code, err := GenerateLinkCode()
		if err != nil {
			return nil, err
		}
		hash, err := HashLinkCode(h.config.LinkPepper, code)
		if err != nil {
			return nil, err
		}
		id, err := CreateWechatLinkChallenge(tx, cloudProvider, session.OpenID, hash, now, now+ttl)
		if errors.Is(err, ErrCloudConflict) {
			continue
		}
		if err != nil {
			return nil, err
		}
		return struct {
			cloudResponse
			ChallengeID string `json:"challengeId"`
			Code        string `json:"code"`
			ExpiresAt   int64  `json:"expiresAt"`
			ExpiresIn   int64  `json:"expiresIn"`
		}{cloudOK, id, code[:4] + "-" + code[4:], now + ttl, ttl}, nil
	}
	return nil, cloudUnavailable
}

func getCloudLinkState(tx *sql.Tx, openID, challengeID string, now int64) (cloudLinkState, error) {
	challenge, err := getOwnedCloudChallenge(tx, openID, challengeID, cloudNotFound)
	if err != nil {
		return cloudLinkState{}, err
	}
	state := challenge.State
	if now >= challenge.ExpiresAt && (state == "started" || state == "web_confirmed") {
		state = "expired"
	}
	return cloudLinkState{cloudOK, state, challenge.ExpiresAt}, nil
}

func getOwnedCloudChallenge(tx *sql.Tx, openID, challengeID string, missing cloudError) (*LinkChallenge, error) {
	challenge, err := GetLinkChallenge(tx, challengeID)
	if err != nil {
		return nil, err
	}
	if challenge == nil {
		return nil, missing
	}
	if challenge.OpenID != openID {
		return nil, cloudLinkFailure(ErrCloudForbidden)
	}
	return challenge, nil
}

func cloudLinkFor(challenge *LinkChallenge, target *accountUser) cloudLinkView {
	out := cloudLinkView{cloudLinkState: cloudLinkState{cloudOK, challenge.State, challenge.ExpiresAt}}
	out.Target.ID, out.Target.Name = target.ID, target.Name
	tail := []rune(challenge.OpenID)
	visible := min(len(tail)-1, 4)
	out.Wechat.Provider = cloudProvider
	out.Wechat.OpenIDHint = "wx_****"
	if visible > 0 {
		out.Wechat.OpenIDHint += string(tail[len(tail)-visible:])
	}
	return out
}

func previewCloudLink(tx *sql.Tx, target *accountUser, codeHash string, now int64) (cloudLinkView, error) {
	challenge, err := GetLinkChallengeByCodeHash(tx, codeHash)
	switch {
	case err != nil:
		return cloudLinkView{}, err
	case challenge == nil:
		return cloudLinkView{}, cloudChallengeMissing
	case now >= challenge.ExpiresAt:
		return cloudLinkView{}, cloudLinkFailure(ErrCloudExpired)
	case challenge.State != "started":
		return cloudLinkView{}, cloudChallengeUsed
	}

	out := cloudLinkFor(challenge, target)
	boundID, bound, err := WechatIdentityByUID(tx, target.ID)
	if err != nil {
		return cloudLinkView{}, err
	}
	switch {
	case boundID == challenge.OpenID:
		out.Reason = "already_linked"
	case bound:
		out.Reason = "uid_already_bound"
	default:
		sourceUID, _, found, err := AccountByWechatIdentity(tx, cloudProvider, challenge.OpenID)
		if err != nil {
			return cloudLinkView{}, err
		}
		if found {
			hasData, err := AccountHasCloudData(tx, sourceUID)
			if err != nil {
				return cloudLinkView{}, err
			}
			if hasData {
				out.Reason = cloudHasData.code
			}
		}
	}
	canLink := out.Reason == ""
	out.CanLink = &canLink
	return out, nil
}

func (h *cloudAPI) finalizeLink(tx *sql.Tx, session *WechatSession, challengeID string, now int64) (cloudSessionResponse, error) {
	if _, err := getOwnedCloudChallenge(tx, session.OpenID, challengeID, cloudChallengeMissing); err != nil {
		return cloudSessionResponse{}, err
	}
	targetUID, err := ConsumeWechatLinkChallenge(tx, challengeID, session.OpenID, now)
	if err != nil {
		return cloudSessionResponse{}, cloudLinkFailure(err)
	}
	account, _, err := cloudAccountFor(tx, targetUID)
	if err != nil {
		return cloudSessionResponse{}, err
	}
	ticket, err := h.issueSession(tx, targetUID, session.OpenID, now)
	if err != nil {
		return cloudSessionResponse{}, err
	}
	if err := RevokeWechatSession(tx, session.TokenHash, now); err != nil {
		return cloudSessionResponse{}, err
	}
	return cloudSessionResponse{cloudAccount: account, Session: ticket, State: "linked"}, nil
}

func cloudLinkFailure(err error) error {
	switch {
	case errors.Is(err, ErrCloudNotFound):
		return cloudChallengeMissing
	case errors.Is(err, ErrCloudExpired):
		return cloudFailure(410, "challenge_expired", "绑定码已过期。")
	case errors.Is(err, ErrCloudForbidden):
		return cloudFailure(403, "challenge_mismatch", "绑定码属于其他微信账号。")
	case errors.Is(err, ErrCloudChallengeTaken):
		return cloudFailure(409, "challenge_taken", "绑定码已由另一账号确认。")
	case errors.Is(err, ErrCloudChallengeUsed), errors.Is(err, ErrCloudConflict):
		return cloudChallengeUsed
	case errors.Is(err, ErrCloudNotConfirmed):
		return cloudFailure(409, "not_confirmed", "请先在网页确认绑定。")
	case errors.Is(err, ErrCloudUIDAlreadyBound), errors.Is(err, ErrCloudAlreadyBound):
		return cloudFailure(409, "uid_already_bound", "网页账号已绑定其他微信账号。")
	case errors.Is(err, ErrCloudAlreadyLinked):
		return cloudFailure(409, "already_linked", "此微信账号已绑定。")
	case errors.Is(err, ErrCloudHasData):
		return cloudHasData
	}
	return err
}

type cloudWriteFields struct {
	cloudRequestSchema
	Generation   *int64      `json:"generation"`
	OpID         string      `json:"opId"`
	BaseRevision *int64      `json:"baseRevision,omitempty"`
	Album        *CloudAlbum `json:"album,omitempty"`
}

type cloudJournalInput struct {
	Bird  *int `json:"bird"`
	Score *int `json:"score"`
	Site  *int `json:"site"`
}

type cloudSaveInput struct {
	cloudWriteFields
	Journal     *[]cloudJournalInput `json:"journal,omitempty"`
	Preferences *PreferencesUpdate   `json:"preferences,omitempty"`
	SourceID    *string              `json:"sourceId,omitempty"`
	MigrationID *string              `json:"migrationId,omitempty"`
}

type cloudWebAlbumInput struct {
	cloudWriteFields
	UID *int64 `json:"uid"`
}

type cloudWriteRequest struct {
	cloudWriteFields
	UID         *int64
	Journal     []CloudBird
	Preferences *PreferencesUpdate
	SourceID    *string
	MigrationID *string
	kind        string
	requestHash string
	sourceHash  string
}

func readCloudWrite(w http.ResponseWriter, r *http.Request, web bool) (*cloudWriteRequest, error) {
	var write cloudWriteRequest
	var canonical any
	if web {
		var input cloudWebAlbumInput
		if err := decodeCloudJSON(w, r, &input, &input.cloudRequestSchema, true); err != nil {
			return nil, err
		}
		if input.UID == nil || *input.UID <= 0 || input.Album == nil {
			return nil, cloudBadInput
		}
		write.cloudWriteFields, write.UID, write.kind = input.cloudWriteFields, input.UID, "web_album"
		canonical = input
	} else {
		var input cloudSaveInput
		if err := decodeCloudJSON(w, r, &input, &input.cloudRequestSchema, true); err != nil {
			return nil, err
		}
		if input.Journal == nil && input.Preferences == nil && input.Album == nil {
			return nil, cloudBadInput
		}
		write.cloudWriteFields, write.kind = input.cloudWriteFields, "save"
		write.Preferences, write.SourceID, write.MigrationID = input.Preferences, input.SourceID, input.MigrationID
		if err := write.validateSave(input.Journal); err != nil {
			return nil, err
		}
		canonical = input
	}
	if !cloudOperationID.MatchString(write.OpID) || write.Generation == nil ||
		*write.Generation < 0 || (write.BaseRevision != nil && *write.BaseRevision < 0) {
		return nil, cloudBadInput
	}
	if write.Album != nil {
		if err := ValidateCloudAlbum(*write.Album); err != nil {
			return nil, err
		}
	}
	hash, err := cloudRequestHash(canonical)
	if err != nil {
		return nil, err
	}
	write.requestHash = hash
	if write.MigrationID != nil {
		// The old archive receipt groups retries across operation IDs.
		// A migration never uses its base revision for concurrency control.
		legacy := canonical.(cloudSaveInput)
		legacy.OpID = ""
		legacy.BaseRevision = nil
		write.sourceHash, err = cloudRequestHash(legacy)
		if err != nil {
			return nil, err
		}
	}
	return &write, nil
}

func (w *cloudWriteRequest) validateSave(journal *[]cloudJournalInput) error {
	if (w.SourceID == nil) != (w.MigrationID == nil) {
		return cloudBadInput
	}
	if w.SourceID != nil && (!cloudSourceID.MatchString(*w.SourceID) || !cloudOperationID.MatchString(*w.MigrationID)) {
		return cloudBadInput
	}
	if journal != nil {
		if len(*journal) > speciesCount {
			return cloudBadInput
		}
		w.Journal = make([]CloudBird, 0, len(*journal))
		for _, b := range *journal {
			if b.Bird == nil || b.Score == nil || b.Site == nil {
				return cloudBadInput
			}
			w.Journal = append(w.Journal, CloudBird{Bird: *b.Bird, Score: *b.Score, Site: *b.Site})
		}
		if err := ValidateCloudJournal(w.Journal); err != nil {
			return err
		}
	}
	if p := w.Preferences; p != nil {
		return ValidatePreferencesUpdate(*p)
	}
	return nil
}

func cloudRequestHash(value any) (string, error) {
	canonical, err := json.Marshal(value)
	if err != nil {
		return "", err
	}
	return hex.EncodeToString(digest(string(canonical))), nil
}

type cloudSaveApplied struct {
	Journal     int          `json:"journal"`
	Preferences []string     `json:"preferences"`
	Album       AlbumApplied `json:"album"`
	Imported    bool         `json:"imported"`
}

type cloudWriteResult struct {
	cloudAccount
	OpID        string             `json:"opId"`
	Duplicate   bool               `json:"duplicate"`
	Preferences accountPreferences `json:"preferences"`
	Applied     cloudSaveApplied   `json:"applied"`
}

func (out cloudWriteResult) forKind(kind string) any {
	if kind != "web_album" {
		return out
	}
	return struct {
		cloudResponse
		cloudVersions
		OpID      string `json:"opId"`
		Duplicate bool   `json:"duplicate"`
		Applied   struct {
			Album AlbumApplied `json:"album"`
		} `json:"applied"`
	}{
		cloudResponse: out.cloudResponse,
		cloudVersions: out.cloudVersions,
		OpID:          out.OpID,
		Duplicate:     out.Duplicate,
		Applied: struct {
			Album AlbumApplied `json:"album"`
		}{out.Applied.Album},
	}
}

func applyCloudWrite(tx *sql.Tx, uid, now int64, w cloudWriteRequest) (any, error) {
	receipt, err := w.findReceipt(tx, uid)
	if err != nil {
		return nil, err
	}
	revision, _, err := GetCloudRevision(tx, uid)
	if err != nil {
		return nil, err
	}
	versions := &cloudVersions{revision.Revision, revision.Generation}
	if *w.Generation != revision.Generation {
		e := cloudFailure(409, "generation_stale", "图鉴轮次已变化，请刷新后重试。")
		e.version = versions
		return nil, e
	}
	if receipt != "" {
		var out cloudWriteResult
		if err := json.Unmarshal([]byte(receipt), &out); err != nil {
			return nil, err
		}
		out.OpID, out.Duplicate, out.cloudVersions = w.OpID, true, *versions
		return out.forKind(w.kind), nil
	}
	if w.MigrationID == nil && w.BaseRevision != nil && *w.BaseRevision != revision.Revision {
		e := cloudFailure(409, "revision_stale", "云存档已变化，请刷新后重试。")
		e.version = versions
		return nil, e
	}

	applied, err := w.merge(tx, uid, now)
	if err != nil {
		return nil, err
	}
	if _, err := BumpCloudRevision(tx, uid, now); err != nil {
		return nil, err
	}
	account, prefs, err := cloudAccountFor(tx, uid)
	if err != nil {
		return nil, err
	}
	out := cloudWriteResult{cloudAccount: account, OpID: w.OpID, Preferences: prefs, Applied: applied}
	result, err := json.Marshal(out)
	if err != nil {
		return nil, err
	}
	if err := PutCloudOp(tx, uid, w.OpID, w.kind, w.requestHash, http.StatusOK, out.Revision, out.Generation, string(result), now); err != nil {
		return nil, err
	}
	if w.MigrationID != nil {
		if err := PutCloudImport(tx, uid, *w.MigrationID, *w.SourceID, w.sourceHash, out.Revision, out.Generation, string(result), now); err != nil {
			return nil, err
		}
	}
	return out.forKind(w.kind), nil
}

func (w *cloudWriteRequest) findReceipt(tx *sql.Tx, uid int64) (string, error) {
	op, err := GetCloudOp(tx, uid, w.OpID)
	if err != nil {
		return "", err
	}
	if op != nil {
		if op.Kind != w.kind || op.RequestHash != w.requestHash {
			return "", cloudFailure(409, "op_conflict", "操作编号已用于其他内容。")
		}
		return op.ResultJSON, nil
	}
	if w.MigrationID == nil {
		return "", nil
	}
	receipt, err := GetCloudImport(tx, uid, *w.MigrationID)
	if err != nil {
		return "", err
	}
	if receipt == nil {
		receipt, err = GetCloudImportBySource(tx, uid, *w.SourceID)
		if err != nil {
			return "", err
		}
	}
	if receipt == nil {
		return "", nil
	}
	if receipt.MigrationID != *w.MigrationID || receipt.SourceID != *w.SourceID || receipt.SourceHash != w.sourceHash {
		return "", cloudFailure(409, "import_conflict", "旧档来源或迁移编号已用于其他内容。")
	}
	return receipt.ResultJSON, nil
}

func (w *cloudWriteRequest) merge(tx *sql.Tx, uid, now int64) (cloudSaveApplied, error) {
	out := cloudSaveApplied{Preferences: []string{}, Imported: w.MigrationID != nil}
	if len(w.Journal) > 0 {
		changed, err := MergeJournalIntoAccount(tx, uid, w.Journal)
		if err != nil {
			return out, err
		}
		out.Journal = changed
	}
	if p := w.Preferences; p != nil {
		applied, err := ApplyPreferences(tx, uid, *p, out.Imported, now)
		if err != nil {
			return out, err
		}
		out.Preferences = applied
	}
	if w.Album != nil {
		applied, err := MergeAlbumMeta(tx, uid, *w.Album, now)
		if err != nil {
			return out, err
		}
		out.Album = applied
	}
	return out, nil
}
