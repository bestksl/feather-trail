package main

import (
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"math"
	"os"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"
)

const cloudSchema = `
CREATE TABLE IF NOT EXISTS account_identities (
 provider TEXT NOT NULL CHECK(provider='wechat'), open_id TEXT NOT NULL,
 uid INTEGER NOT NULL REFERENCES accounts(uid) ON DELETE CASCADE,
 created INTEGER NOT NULL, PRIMARY KEY(provider,open_id), UNIQUE(uid,provider)
);
CREATE INDEX IF NOT EXISTS account_identity_uid ON account_identities(uid);
CREATE TABLE IF NOT EXISTS wechat_challenges (
 id TEXT PRIMARY KEY NOT NULL, code_hash TEXT NOT NULL,
 provider TEXT NOT NULL CHECK(provider='wechat'), open_id TEXT NOT NULL,
 uid INTEGER REFERENCES accounts(uid) ON DELETE CASCADE,
 state TEXT NOT NULL DEFAULT 'started'
   CHECK(state IN ('started','web_confirmed','consumed','cancelled','expired')),
 attempts INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
 web_confirmed_at INTEGER, consumed_at INTEGER, cancelled_at INTEGER
);
CREATE INDEX IF NOT EXISTS wechat_challenge_code ON wechat_challenges(code_hash,created_at DESC,id DESC);
CREATE UNIQUE INDEX IF NOT EXISTS wechat_challenge_active_code ON wechat_challenges(code_hash)
 WHERE state IN ('started','web_confirmed');
CREATE INDEX IF NOT EXISTS wechat_challenge_open ON wechat_challenges(open_id,state);
CREATE INDEX IF NOT EXISTS wechat_challenge_expiry ON wechat_challenges(expires_at);
CREATE INDEX IF NOT EXISTS wechat_challenge_uid ON wechat_challenges(uid);
CREATE TABLE IF NOT EXISTS wechat_sessions (
 token_hash TEXT PRIMARY KEY NOT NULL,
 uid INTEGER NOT NULL REFERENCES accounts(uid) ON DELETE CASCADE,
 provider TEXT NOT NULL CHECK(provider='wechat'), open_id TEXT NOT NULL,
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, revoked_at INTEGER, last_used_at INTEGER
);
CREATE INDEX IF NOT EXISTS wechat_session_uid ON wechat_sessions(uid);
CREATE INDEX IF NOT EXISTS wechat_session_expiry ON wechat_sessions(expires_at);
CREATE TABLE IF NOT EXISTS cloud_revisions (
 uid INTEGER PRIMARY KEY REFERENCES accounts(uid) ON DELETE CASCADE,
 schema_version INTEGER NOT NULL DEFAULT 1, revision INTEGER NOT NULL DEFAULT 0,
 updated_at INTEGER NOT NULL DEFAULT 0
);
INSERT INTO cloud_revisions(uid)
 SELECT uid FROM accounts a WHERE NOT EXISTS
 (SELECT 1 FROM cloud_revisions r WHERE r.uid=a.uid);
CREATE TABLE IF NOT EXISTS cloud_ops (
 uid INTEGER NOT NULL REFERENCES accounts(uid) ON DELETE CASCADE,
 op_id TEXT NOT NULL, kind TEXT NOT NULL, request_hash TEXT NOT NULL, status INTEGER NOT NULL,
 result_revision INTEGER NOT NULL, result_generation INTEGER NOT NULL,
 result_json TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(uid,op_id)
);
CREATE TABLE IF NOT EXISTS cloud_imports (
 uid INTEGER NOT NULL REFERENCES accounts(uid) ON DELETE CASCADE,
 migration_id TEXT NOT NULL, source_id TEXT NOT NULL, source_hash TEXT NOT NULL,
 result_revision INTEGER NOT NULL, result_generation INTEGER NOT NULL,
 result_json TEXT, created_at INTEGER NOT NULL, PRIMARY KEY(uid,migration_id), UNIQUE(uid,source_id)
);
CREATE TABLE IF NOT EXISTS album_meta (
 uid INTEGER PRIMARY KEY REFERENCES accounts(uid) ON DELETE CASCADE,
 schema_version INTEGER NOT NULL DEFAULT 1, data_json TEXT NOT NULL,
 updated_at INTEGER NOT NULL DEFAULT 0
);`

var (
	ErrCloudNotFound             = errors.New("cloud record not found")
	ErrCloudConflict             = errors.New("cloud record conflict")
	ErrCloudExpired              = errors.New("cloud record expired")
	ErrCloudRevoked              = errors.New("cloud session revoked")
	ErrCloudForbidden            = errors.New("cloud access forbidden")
	ErrCloudAlreadyBound         = errors.New("WeChat identity already bound")
	ErrCloudChallengeTaken       = errors.New("link challenge taken")
	ErrCloudChallengeUsed        = errors.New("link challenge used")
	ErrCloudNotConfirmed         = errors.New("link challenge unconfirmed")
	ErrCloudUIDAlreadyBound      = errors.New("account already bound to another WeChat identity")
	ErrCloudAlreadyLinked        = errors.New("account already linked to this WeChat identity")
	ErrCloudHasData              = errors.New("WeChat account has cloud data")
	ErrCloudWechatAccountHasData = ErrCloudHasData
)

func validWechatIdentity(provider, openID string) bool {
	return provider == "wechat" && len(openID) > 0 && len(openID) <= 128
}

func validCloudHex(value string, length int) bool {
	if len(value) != length {
		return false
	}
	_, err := hex.DecodeString(value)
	return err == nil
}

func AccountByUID(tx *sql.Tx, uid int64) (*accountUser, error) {
	return scanAccountUser(tx.QueryRow(`SELECT `+accountUserColumns+`
	  FROM accounts a JOIN account_preferences p USING(uid) WHERE a.uid=?`, uid), nil)
}

func AccountByWechatIdentity(tx *sql.Tx, provider, openID string) (uid int64, albumKey string, found bool, err error) {
	if !validWechatIdentity(provider, openID) {
		return 0, "", false, badInput("微信身份无效。")
	}
	err = tx.QueryRow(`SELECT uid,album_key FROM account_identities
	  JOIN account_preferences USING(uid) WHERE provider=? AND open_id=?`, provider, openID).Scan(&uid, &albumKey)
	if errors.Is(err, sql.ErrNoRows) {
		return 0, "", false, nil
	}
	return uid, albumKey, err == nil, err
}

func WechatIdentityByUID(tx *sql.Tx, uid int64) (openID string, found bool, err error) {
	err = tx.QueryRow("SELECT open_id FROM account_identities WHERE provider='wechat' AND uid=?", uid).Scan(&openID)
	if errors.Is(err, sql.ErrNoRows) {
		return "", false, nil
	}
	return openID, err == nil, err
}

func BindWechatIdentity(tx *sql.Tx, provider, openID string, uid, now int64) error {
	current, _, found, err := AccountByWechatIdentity(tx, provider, openID)
	if err != nil {
		return err
	}
	if _, _, err := GetCloudRevision(tx, uid); err != nil {
		return err
	}
	if found {
		if current == uid {
			return nil
		}
		return ErrCloudAlreadyBound
	}
	result, err := tx.Exec(`INSERT INTO account_identities(provider,open_id,uid,created)
	  VALUES(?,?,?,?) ON CONFLICT DO NOTHING`, provider, openID, uid, now)
	return cloudOneRow(result, err, ErrCloudAlreadyBound)
}

func EnsureWechatAccount(tx *sql.Tx, provider, openID string, now int64) (uid int64, albumKey string, created bool, err error) {
	uid, albumKey, found, err := AccountByWechatIdentity(tx, provider, openID)
	if err != nil || found {
		return uid, albumKey, false, err
	}
	// These verifiers have no corresponding user password or recovery code.
	random, err := randomBytes(90)
	if err != nil {
		return 0, "", false, err
	}
	login := "wx_" + hex.EncodeToString(random[:10])
	result, err := tx.Exec(`INSERT INTO accounts(login,nickname,salt,secret,recovery,created)
	  VALUES(?,?,?,?,?,?)`, login, "微信玩家", random[10:26], random[26:58], random[58:], now)
	if err != nil {
		return 0, "", false, err
	}
	uid, err = result.LastInsertId()
	if err != nil {
		return 0, "", false, err
	}
	if _, err = tx.Exec("INSERT INTO account_preferences(uid) VALUES(?)", uid); err != nil {
		return 0, "", false, err
	}
	if _, err = tx.Exec("INSERT INTO cloud_revisions(uid,updated_at) VALUES(?,?)", uid, now); err != nil {
		return 0, "", false, err
	}
	if _, err = tx.Exec("INSERT INTO account_identities(provider,open_id,uid,created) VALUES(?,?,?,?)", provider, openID, uid, now); err != nil {
		return 0, "", false, err
	}
	err = tx.QueryRow("SELECT album_key FROM account_preferences WHERE uid=?", uid).Scan(&albumKey)
	return uid, albumKey, err == nil, err
}

func AccountHasCloudData(tx *sql.Tx, uid int64) (bool, error) {
	var has bool
	err := tx.QueryRow(`SELECT
	  EXISTS(SELECT 1 FROM journal j WHERE j.uid=a.uid) OR
	  EXISTS(SELECT 1 FROM album_meta m WHERE m.uid=a.uid) OR
	  EXISTS(SELECT 1 FROM cloud_revisions r WHERE r.uid=a.uid AND r.revision>0) OR
	  EXISTS(SELECT 1 FROM account_preferences p WHERE p.uid=a.uid AND
	    (p.skin<>'' OR p.body<>'' OR p.optic<>'' OR p.sight<>''))
	  FROM accounts a WHERE uid=?`, uid).Scan(&has)
	if errors.Is(err, sql.ErrNoRows) {
		err = ErrCloudNotFound
	}
	return has, err
}

const linkCodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

func GenerateLinkCode() (string, error) {
	random, err := randomBytes(8)
	if err != nil {
		return "", err
	}
	// The alphabet has 32 symbols, so every byte maps to a symbol evenly.
	for i, value := range random {
		random[i] = linkCodeAlphabet[int(value)%len(linkCodeAlphabet)]
	}
	return string(random), nil
}

func NormalizeLinkCode(code string) string {
	return strings.Map(func(r rune) rune {
		if r == '-' || unicode.IsSpace(r) {
			return -1
		}
		return unicode.ToUpper(r)
	}, code)
}

func HashLinkCode(pepper []byte, code string) (string, error) {
	code = NormalizeLinkCode(code)
	if len(pepper) == 0 || len(code) != 8 {
		return "", badInput("绑定码无效。")
	}
	for _, r := range code {
		if !strings.ContainsRune(linkCodeAlphabet, r) {
			return "", badInput("绑定码无效。")
		}
	}
	return hex.EncodeToString(digest(string(pepper) + ":" + code)), nil
}

type LinkChallenge struct {
	ID, Provider, OpenID, CodeHash, State   string
	UID                                     *int64
	Attempts                                int
	CreatedAt, ExpiresAt                    int64
	WebConfirmedAt, ConsumedAt, CancelledAt *int64
}

func CreateWechatLinkChallenge(tx *sql.Tx, provider, openID, codeHash string, now, expiresAt int64) (string, error) {
	if !validWechatIdentity(provider, openID) || !validCloudHex(codeHash, 64) || expiresAt <= now {
		return "", badInput("绑定请求无效。")
	}
	raw, err := randomBytes(16)
	if err != nil {
		return "", err
	}
	id := hex.EncodeToString(raw)
	// Expired challenges can no longer reserve a short code.
	if _, err = tx.Exec(`UPDATE wechat_challenges SET state='expired'
	  WHERE code_hash=? AND expires_at<=? AND state IN ('started','web_confirmed')`, codeHash, now); err != nil {
		return "", err
	}
	if _, err = tx.Exec(`UPDATE wechat_challenges SET state='cancelled',cancelled_at=?
	  WHERE provider=? AND open_id=? AND state IN ('started','web_confirmed')`, now, provider, openID); err != nil {
		return "", err
	}
	result, err := tx.Exec(`INSERT INTO wechat_challenges(id,code_hash,provider,open_id,created_at,expires_at)
	  VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING`, id, codeHash, provider, openID, now, expiresAt)
	if err = cloudOneRow(result, err, ErrCloudConflict); err != nil {
		return "", err
	}
	return id, nil
}

const cloudChallengeColumns = `id,provider,open_id,code_hash,state,uid,attempts,
 created_at,expires_at,web_confirmed_at,consumed_at,cancelled_at`

func scanCloudChallenge(row *sql.Row) (*LinkChallenge, error) {
	var c LinkChallenge
	err := row.Scan(&c.ID, &c.Provider, &c.OpenID, &c.CodeHash, &c.State, &c.UID, &c.Attempts,
		&c.CreatedAt, &c.ExpiresAt, &c.WebConfirmedAt, &c.ConsumedAt, &c.CancelledAt)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &c, nil
}

func GetLinkChallenge(tx *sql.Tx, id string) (*LinkChallenge, error) {
	if !validCloudHex(id, 32) {
		return nil, badInput("绑定请求无效。")
	}
	return scanCloudChallenge(tx.QueryRow("SELECT "+cloudChallengeColumns+" FROM wechat_challenges WHERE id=?", id))
}

func GetLinkChallengeByCodeHash(tx *sql.Tx, codeHash string) (*LinkChallenge, error) {
	if !validCloudHex(codeHash, 64) {
		return nil, badInput("绑定码无效。")
	}
	return scanCloudChallenge(tx.QueryRow("SELECT "+cloudChallengeColumns+
		" FROM wechat_challenges WHERE code_hash=? ORDER BY created_at DESC,id DESC LIMIT 1", codeHash))
}

func ConfirmWechatLinkChallengeByCode(tx *sql.Tx, codeHash string, uid, now int64) (*LinkChallenge, error) {
	c, err := GetLinkChallengeByCodeHash(tx, codeHash)
	if err != nil {
		return nil, err
	}
	return confirmCloudChallenge(tx, c, uid, now)
}

func ConfirmLinkChallenge(tx *sql.Tx, id string, uid, now int64) (*LinkChallenge, error) {
	c, err := GetLinkChallenge(tx, id)
	if err != nil {
		return nil, err
	}
	return confirmCloudChallenge(tx, c, uid, now)
}

func confirmCloudChallenge(tx *sql.Tx, c *LinkChallenge, uid, now int64) (*LinkChallenge, error) {
	if c == nil {
		return nil, ErrCloudNotFound
	}
	if c.ExpiresAt <= now {
		return nil, ErrCloudExpired
	}
	switch c.State {
	case "web_confirmed":
		if c.UID != nil && *c.UID == uid {
			return c, nil
		}
		return nil, ErrCloudChallengeTaken
	case "started":
	default:
		return nil, ErrCloudChallengeUsed
	}
	if _, _, err := GetCloudRevision(tx, uid); err != nil {
		return nil, err
	}
	openID, found, err := WechatIdentityByUID(tx, uid)
	if err != nil {
		return nil, err
	}
	if found {
		if openID == c.OpenID {
			return nil, ErrCloudAlreadyLinked
		}
		return nil, ErrCloudUIDAlreadyBound
	}
	result, err := tx.Exec(`UPDATE wechat_challenges SET state='web_confirmed',uid=?,web_confirmed_at=?
	  WHERE id=? AND state='started' AND expires_at>?`, uid, now, c.ID, now)
	if err = cloudOneRow(result, err, ErrCloudConflict); err != nil {
		return nil, err
	}
	c.State, c.UID, c.WebConfirmedAt = "web_confirmed", &uid, &now
	return c, nil
}

func ConsumeWechatLinkChallenge(tx *sql.Tx, id, openID string, now int64) (int64, error) {
	c, err := GetLinkChallenge(tx, id)
	if err != nil {
		return 0, err
	}
	if c == nil {
		return 0, ErrCloudNotFound
	}
	if c.OpenID != openID {
		return 0, ErrCloudForbidden
	}
	if c.ExpiresAt <= now {
		return 0, ErrCloudExpired
	}
	switch c.State {
	case "started":
		return 0, ErrCloudNotConfirmed
	case "web_confirmed":
		if c.UID == nil {
			return 0, ErrCloudConflict
		}
	default:
		return 0, ErrCloudChallengeUsed
	}
	uid := *c.UID
	if _, _, err = GetCloudRevision(tx, uid); err != nil {
		return 0, err
	}
	target, bound, err := WechatIdentityByUID(tx, uid)
	if err != nil {
		return 0, err
	}
	if bound && target != openID {
		return 0, ErrCloudUIDAlreadyBound
	}
	source, _, found, err := AccountByWechatIdentity(tx, c.Provider, openID)
	if err != nil {
		return 0, err
	}
	switch {
	case !found:
		if err = BindWechatIdentity(tx, c.Provider, openID, uid, now); err != nil {
			return 0, err
		}
	case source != uid:
		hasData, err := AccountHasCloudData(tx, source)
		if err != nil {
			return 0, err
		}
		if hasData {
			return 0, ErrCloudHasData
		}
		if _, err = tx.Exec("UPDATE account_identities SET uid=? WHERE provider=? AND open_id=?", uid, c.Provider, openID); err != nil {
			return 0, err
		}
		if err = RevokeWechatSessionsForUID(tx, source, now); err != nil {
			return 0, err
		}
	}
	result, err := tx.Exec(`UPDATE wechat_challenges SET state='consumed',consumed_at=?
	  WHERE id=? AND state='web_confirmed'`, now, id)
	return uid, cloudOneRow(result, err, ErrCloudConflict)
}

func CancelWechatLinkChallenge(tx *sql.Tx, id string, now int64) error {
	if !validCloudHex(id, 32) {
		return badInput("绑定请求无效。")
	}
	_, err := tx.Exec(`UPDATE wechat_challenges SET state='cancelled',cancelled_at=?
	  WHERE id=? AND state IN ('started','web_confirmed')`, now, id)
	return err
}

type WechatSession struct {
	TokenHash             string
	UID                   int64
	Provider, OpenID      string
	CreatedAt, ExpiresAt  int64
	RevokedAt, LastUsedAt *int64
}

func CreateWechatSession(tx *sql.Tx, uid int64, provider, openID, tokenHash string, now, expiresAt int64) error {
	if !validWechatIdentity(provider, openID) || !validCloudHex(tokenHash, 64) || expiresAt <= now {
		return badInput("微信会话无效。")
	}
	_, err := tx.Exec(`INSERT INTO wechat_sessions(token_hash,uid,provider,open_id,created_at,expires_at)
	  VALUES(?,?,?,?,?,?)`, tokenHash, uid, provider, openID, now, expiresAt)
	return err
}

func GetWechatSession(tx *sql.Tx, tokenHash string, now int64) (*WechatSession, error) {
	if !validCloudHex(tokenHash, 64) {
		return nil, badInput("微信会话无效。")
	}
	var s WechatSession
	err := tx.QueryRow(`SELECT token_hash,uid,provider,open_id,created_at,expires_at,revoked_at,last_used_at
	  FROM wechat_sessions WHERE token_hash=?`, tokenHash).
		Scan(&s.TokenHash, &s.UID, &s.Provider, &s.OpenID, &s.CreatedAt, &s.ExpiresAt, &s.RevokedAt, &s.LastUsedAt)
	switch {
	case errors.Is(err, sql.ErrNoRows):
		return nil, nil
	case err != nil:
		return nil, err
	case s.RevokedAt != nil:
		return nil, ErrCloudRevoked
	case s.ExpiresAt <= now:
		return nil, ErrCloudExpired
	default:
		return &s, nil
	}
}

func RevokeWechatSession(tx *sql.Tx, tokenHash string, now int64) error {
	if !validCloudHex(tokenHash, 64) {
		return badInput("微信会话无效。")
	}
	_, err := tx.Exec("UPDATE wechat_sessions SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL", now, tokenHash)
	return err
}

func RevokeWechatSessionsForUID(tx *sql.Tx, uid, now int64) error {
	_, err := tx.Exec("UPDATE wechat_sessions SET revoked_at=? WHERE uid=? AND revoked_at IS NULL", now, uid)
	return err
}

type CloudRevision struct {
	UID                             int64
	SchemaVersion                   int
	Revision, Generation, UpdatedAt int64
}

func GetCloudRevision(tx *sql.Tx, uid int64) (CloudRevision, bool, error) {
	var r CloudRevision
	var found bool
	err := tx.QueryRow(`SELECT a.uid,COALESCE(r.schema_version,1),COALESCE(r.revision,0),
	  a.generation,COALESCE(r.updated_at,0),r.uid IS NOT NULL
	  FROM accounts a LEFT JOIN cloud_revisions r USING(uid) WHERE a.uid=?`, uid).
		Scan(&r.UID, &r.SchemaVersion, &r.Revision, &r.Generation, &r.UpdatedAt, &found)
	if errors.Is(err, sql.ErrNoRows) {
		err = ErrCloudNotFound
	}
	return r, found, err
}

func BumpCloudRevision(tx *sql.Tx, uid, now int64) (CloudRevision, error) {
	result, err := tx.Exec(`INSERT INTO cloud_revisions(uid,revision,updated_at)
	  SELECT uid,1,? FROM accounts WHERE uid=?
	  ON CONFLICT(uid) DO UPDATE SET revision=revision+1,updated_at=excluded.updated_at`, now, uid)
	if err = cloudOneRow(result, err, ErrCloudNotFound); err != nil {
		return CloudRevision{}, err
	}
	r, _, err := GetCloudRevision(tx, uid)
	return r, err
}

type CloudOp struct {
	UID                              int64
	OpID, Kind, RequestHash          string
	Status                           int
	ResultRevision, ResultGeneration int64
	ResultJSON                       string
	CreatedAt                        int64
}

type CloudImport struct {
	UID                               int64
	MigrationID, SourceID, SourceHash string
	ResultRevision, ResultGeneration  int64
	ResultJSON                        string
	CreatedAt                         int64
}

var (
	cloudOperationID = regexp.MustCompile(`^[A-Za-z0-9._:-]{8,64}$`)
	cloudSourceID    = regexp.MustCompile(`^[A-Za-z0-9._:-]{1,128}$`)
)

func GetCloudOp(tx *sql.Tx, uid int64, opID string) (*CloudOp, error) {
	if !cloudOperationID.MatchString(opID) {
		return nil, badInput("云存档操作编号无效。")
	}
	var op CloudOp
	err := tx.QueryRow(`SELECT uid,op_id,kind,request_hash,status,result_revision,result_generation,result_json,created_at
	  FROM cloud_ops WHERE uid=? AND op_id=?`, uid, opID).
		Scan(&op.UID, &op.OpID, &op.Kind, &op.RequestHash, &op.Status, &op.ResultRevision, &op.ResultGeneration, &op.ResultJSON, &op.CreatedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &op, nil
}

func PutCloudOp(tx *sql.Tx, uid int64, opID, kind, requestHash string, status int, resultRevision, resultGeneration int64, resultJSON string, now int64) error {
	if !cloudOperationID.MatchString(opID) || len(requestHash) == 0 || len(requestHash) > 128 {
		return badInput("云存档操作编号或摘要无效。")
	}
	result, err := tx.Exec(`INSERT INTO cloud_ops(uid,op_id,kind,request_hash,status,result_revision,result_generation,result_json,created_at)
	  VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(uid,op_id) DO NOTHING`,
		uid, opID, kind, requestHash, status, resultRevision, resultGeneration, resultJSON, now)
	return cloudOneRow(result, err, ErrCloudConflict)
}

func GetCloudImport(tx *sql.Tx, uid int64, migrationID string) (*CloudImport, error) {
	if !cloudOperationID.MatchString(migrationID) {
		return nil, badInput("旧档迁移编号无效。")
	}
	return scanCloudImport(tx.QueryRow(cloudImportSelect+" WHERE uid=? AND migration_id=?", uid, migrationID))
}

func GetCloudImportBySource(tx *sql.Tx, uid int64, sourceID string) (*CloudImport, error) {
	if !cloudSourceID.MatchString(sourceID) {
		return nil, badInput("旧档来源无效。")
	}
	return scanCloudImport(tx.QueryRow(cloudImportSelect+" WHERE uid=? AND source_id=?", uid, sourceID))
}

const cloudImportSelect = `SELECT uid,migration_id,source_id,source_hash,
 result_revision,result_generation,COALESCE(result_json,''),created_at FROM cloud_imports`

func scanCloudImport(row *sql.Row) (*CloudImport, error) {
	var i CloudImport
	err := row.Scan(&i.UID, &i.MigrationID, &i.SourceID, &i.SourceHash,
		&i.ResultRevision, &i.ResultGeneration, &i.ResultJSON, &i.CreatedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &i, nil
}

func PutCloudImport(tx *sql.Tx, uid int64, migrationID, sourceID, sourceHash string, resultRevision, resultGeneration int64, resultJSON string, now int64) error {
	if !cloudOperationID.MatchString(migrationID) || !cloudSourceID.MatchString(sourceID) || len(sourceHash) == 0 || len(sourceHash) > 128 {
		return badInput("旧档迁移编号、来源或摘要无效。")
	}
	result, err := tx.Exec(`INSERT INTO cloud_imports(uid,migration_id,source_id,source_hash,result_revision,result_generation,result_json,created_at)
	  VALUES(?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING`,
		uid, migrationID, sourceID, sourceHash, resultRevision, resultGeneration, resultJSON, now)
	return cloudOneRow(result, err, ErrCloudConflict)
}

func cloudOneRow(result sql.Result, err, conflict error) error {
	if err != nil {
		return err
	}
	n, err := result.RowsAffected()
	if err == nil && n != 1 {
		return conflict
	}
	return err
}

type CloudBird struct {
	Bird  int `json:"bird"`
	Score int `json:"score"`
	Site  int `json:"site"`
}

func LoadJournalSummary(tx *sql.Tx, uid int64) ([]birdRecord, error) {
	rows, err := tx.Query("SELECT bird,score,site FROM journal WHERE uid=? ORDER BY bird", uid)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	birds := []birdRecord{}
	for rows.Next() {
		var b birdRecord
		if err = rows.Scan(&b.Bird, &b.Score, &b.Site); err != nil {
			return nil, err
		}
		birds = append(birds, b)
	}
	return birds, rows.Err()
}

func ValidateCloudJournal(entries []CloudBird) error {
	if len(entries) > speciesCount {
		return badInput("一次最多合并 420 种鸟。")
	}
	for _, b := range entries {
		if b.Bird < 0 || b.Bird >= speciesCount || b.Score < 0 || b.Score > 100 || b.Site < 0 || b.Site > 7 {
			return badInput("图鉴记录无效，未合并。")
		}
	}
	return nil
}

func MergeJournalIntoAccount(tx *sql.Tx, uid int64, entries []CloudBird) (int, error) {
	if err := ValidateCloudJournal(entries); err != nil {
		return 0, err
	}
	if len(entries) == 0 {
		return 0, nil
	}
	stmt, err := tx.Prepare(`INSERT INTO journal(uid,bird,score,site) VALUES(?,?,?,?)` + journalConflict)
	if err != nil {
		return 0, err
	}
	defer stmt.Close()
	changed := 0
	for _, b := range entries {
		result, err := stmt.Exec(uid, b.Bird, b.Score, b.Site)
		if err != nil {
			return 0, err
		}
		n, err := result.RowsAffected()
		if err != nil {
			return 0, err
		}
		changed += int(n)
	}
	return changed, nil
}

func LoadPreferences(tx *sql.Tx, uid int64) (accountPreferences, error) {
	var p accountPreferences
	err := tx.QueryRow("SELECT skin,body,optic,sight FROM account_preferences WHERE uid=?", uid).
		Scan(&p.Skin, &p.Body, &p.Optic, &p.Sight)
	if errors.Is(err, sql.ErrNoRows) {
		err = ErrCloudNotFound
	}
	return p, err
}

type PreferencesUpdate struct {
	Skin  *string `json:"skin,omitempty"`
	Body  *string `json:"body,omitempty"`
	Optic *string `json:"optic,omitempty"`
	Sight *string `json:"sight,omitempty"`
}

func ValidatePreferencesUpdate(upd PreferencesUpdate) error {
	invalid := badInput("请单独选择有效的皮肤或完整的器材组合。")
	if upd.Skin != nil && !skins[*upd.Skin] {
		return invalid
	}
	if upd.Body == nil && upd.Optic == nil && upd.Sight == nil {
		return nil
	}
	if upd.Body == nil || upd.Optic == nil || upd.Sight == nil ||
		!equipmentID.MatchString(*upd.Body) || !equipmentID.MatchString(*upd.Optic) ||
		(*upd.Sight != "evf" && *upd.Sight != "dot") {
		return invalid
	}
	return nil
}

func ApplyPreferences(tx *sql.Tx, uid int64, upd PreferencesUpdate, importMode bool, _ int64) ([]string, error) {
	if err := ValidatePreferencesUpdate(upd); err != nil {
		return nil, err
	}
	current, err := LoadPreferences(tx, uid)
	if err != nil {
		return nil, err
	}
	applied := []string{}
	if upd.Skin != nil && (!importMode || current.Skin == "") {
		current.Skin = *upd.Skin
		applied = append(applied, "skin")
	}
	if upd.Body != nil && (!importMode || (current.Body == "" && current.Optic == "" && current.Sight == "")) {
		current.Body, current.Optic, current.Sight = *upd.Body, *upd.Optic, *upd.Sight
		applied = append(applied, "camera")
	}
	if len(applied) == 0 {
		return applied, nil
	}
	_, err = tx.Exec("UPDATE account_preferences SET skin=?,body=?,optic=?,sight=? WHERE uid=?",
		current.Skin, current.Body, current.Optic, current.Sight, uid)
	return applied, err
}

type cloudPublicUser struct {
	ID       int64  `json:"id"`
	Name     string `json:"name"`
	AlbumKey string `json:"albumKey"`
}

type CloudSnapshot struct {
	Enabled       bool               `json:"enabled"`
	SchemaVersion int                `json:"schemaVersion"`
	Revision      int64              `json:"revision"`
	Generation    int64              `json:"generation"`
	User          *cloudPublicUser   `json:"user"`
	Preferences   accountPreferences `json:"preferences"`
	Journal       []birdRecord       `json:"journal"`
	Album         json.RawMessage    `json:"album"`
}

func LoadCloudSnapshot(tx *sql.Tx, uid int64) (CloudSnapshot, error) {
	r, _, err := GetCloudRevision(tx, uid)
	if err != nil {
		return CloudSnapshot{}, err
	}
	var s CloudSnapshot
	s.Enabled, s.SchemaVersion, s.Revision, s.Generation = true, r.SchemaVersion, r.Revision, r.Generation
	s.User = &cloudPublicUser{ID: uid}
	p := &s.Preferences
	err = tx.QueryRow(`SELECT a.nickname,p.album_key,p.skin,p.body,p.optic,p.sight
	  FROM accounts a JOIN account_preferences p USING(uid) WHERE a.uid=?`, uid).
		Scan(&s.User.Name, &s.User.AlbumKey, &p.Skin, &p.Body, &p.Optic, &p.Sight)
	if err != nil {
		return CloudSnapshot{}, err
	}
	s.Journal, err = LoadJournalSummary(tx, uid)
	if err != nil {
		return CloudSnapshot{}, err
	}
	album, found, err := GetAlbumMeta(tx, uid)
	if err != nil {
		return CloudSnapshot{}, err
	}
	if !found {
		album = emptyCloudAlbum
	}
	s.Album = json.RawMessage(album)
	return s, nil
}

const emptyCloudAlbum = `{"guide":{},"lakeRecords":[],"islandRecords":[],"mountainRecords":[],"photos":[],"deletedPhotos":[]}`

type CloudPhoto struct {
	ID      string   `json:"id"`
	Key     *string  `json:"key,omitempty"`
	Name    *string  `json:"name,omitempty"`
	Site    *int     `json:"site,omitempty"`
	Body    *string  `json:"body,omitempty"`
	Lens    *string  `json:"lens,omitempty"`
	MM      *int     `json:"mm,omitempty"`
	Score   *int     `json:"score,omitempty"`
	Sharp   *int     `json:"sharp,omitempty"`
	Compose *int     `json:"compose,omitempty"`
	Size    *int     `json:"size,omitempty"`
	Fstop   *float64 `json:"fstop,omitempty"`
	ISO     *int     `json:"iso,omitempty"`
	Speed   *string  `json:"speed,omitempty"`
	Sight   *string  `json:"sight,omitempty"`
	Gyro    *bool    `json:"gyro,omitempty"`
	Flying  *bool    `json:"flying,omitempty"`
	Guest   *bool    `json:"guest,omitempty"`
	Note    *string  `json:"note,omitempty"`
	Pan     *bool    `json:"pan,omitempty"`
	Habitat *bool    `json:"habitat,omitempty"`
	Flight  *bool    `json:"flight,omitempty"`
	Time    *int64   `json:"time,omitempty"`
}

type CloudAlbum struct {
	Guide           map[string]int `json:"guide,omitempty"`
	LakeRecords     []int          `json:"lakeRecords,omitempty"`
	IslandRecords   []int          `json:"islandRecords,omitempty"`
	MountainRecords []int          `json:"mountainRecords,omitempty"`
	Photos          []CloudPhoto   `json:"photos,omitempty"`
	DeletedPhotos   []string       `json:"deletedPhotos,omitempty"`
}

type AlbumApplied struct {
	Guide         int `json:"guide"`
	Records       int `json:"records"`
	Photos        int `json:"photos"`
	DeletedPhotos int `json:"deletedPhotos"`
}

var cloudPhotoID = regexp.MustCompile(`^[A-Za-z0-9._~-]{1,64}$`)

func validCloudDiscoveryKey(key string) bool {
	if len(key) < 2 || len(key) > 4 {
		return false
	}
	n, err := strconv.Atoi(key[1:])
	return err == nil && n >= 0 && strconv.Itoa(n) == key[1:] &&
		((key[0] == 'b' && n < speciesCount) || (key[0] == 'i' && n < 18))
}

func inCloudRange[T int | int64 | float64](value *T, lo, hi T) bool {
	return value == nil || (*value >= lo && *value <= hi)
}

func cloudRuneLimit(value *string, limit int) bool {
	return value == nil || utf8.RuneCountInString(*value) <= limit
}

func validCloudPhoto(p CloudPhoto) bool {
	return cloudPhotoID.MatchString(p.ID) &&
		(p.Key == nil || *p.Key == "" || validCloudDiscoveryKey(*p.Key)) &&
		(p.Sight == nil || *p.Sight == "evf" || *p.Sight == "dot") &&
		cloudRuneLimit(p.Name, 40) && cloudRuneLimit(p.Body, 48) && cloudRuneLimit(p.Lens, 48) &&
		cloudRuneLimit(p.Speed, 16) && cloudRuneLimit(p.Note, 80) &&
		inCloudRange(p.Site, 0, 7) && inCloudRange(p.MM, 1, 3000) && inCloudRange(p.Score, 0, 100) &&
		inCloudRange(p.Sharp, 0, 45) && inCloudRange(p.Compose, 0, 30) && inCloudRange(p.Size, 0, 25) &&
		inCloudRange(p.Fstop, 0.5, 64) && inCloudRange(p.ISO, 1, 204800) && inCloudRange(p.Time, 0, math.MaxInt64)
}

func ValidateCloudAlbum(upd CloudAlbum) error {
	invalid := badInput("相册元数据无效。")
	if len(upd.Guide) > 378 || len(upd.Photos) > 36 || len(upd.DeletedPhotos) > 36 {
		return invalid
	}
	for key, count := range upd.Guide {
		if !validCloudDiscoveryKey(key) || count < 0 || count > 100000 {
			return invalid
		}
	}
	for _, records := range [][]int{upd.LakeRecords, upd.MountainRecords, upd.IslandRecords} {
		if len(records) > speciesCount {
			return invalid
		}
		for _, bird := range records {
			if bird < 0 || bird >= speciesCount {
				return invalid
			}
		}
	}
	for _, p := range upd.Photos {
		if !validCloudPhoto(p) {
			return invalid
		}
		raw, err := json.Marshal(p)
		if err != nil || len(raw) > 1<<10 {
			return badInput("单张照片的元数据不能超过 1 KiB。")
		}
	}
	for _, id := range upd.DeletedPhotos {
		if !cloudPhotoID.MatchString(id) {
			return invalid
		}
	}
	return nil
}

func GetAlbumMeta(tx *sql.Tx, uid int64) (dataJSON string, found bool, err error) {
	err = tx.QueryRow("SELECT data_json FROM album_meta WHERE uid=?", uid).Scan(&dataJSON)
	if errors.Is(err, sql.ErrNoRows) {
		return "", false, nil
	}
	return dataJSON, err == nil, err
}

func PutAlbumMeta(tx *sql.Tx, uid int64, dataJSON string, now int64) error {
	if len(dataJSON) > 64<<10 || !json.Valid([]byte(dataJSON)) {
		return badInput("相册元数据无效或过大。")
	}
	_, err := tx.Exec(`INSERT INTO album_meta(uid,data_json,updated_at) VALUES(?,?,?)
	  ON CONFLICT(uid) DO UPDATE SET schema_version=1,data_json=excluded.data_json,updated_at=excluded.updated_at`,
		uid, dataJSON, now)
	return err
}

func MergeAlbumMeta(tx *sql.Tx, uid int64, upd CloudAlbum, now int64) (AlbumApplied, error) {
	var applied AlbumApplied
	if err := ValidateCloudAlbum(upd); err != nil {
		return applied, err
	}
	if len(upd.Guide)+len(upd.Photos)+len(upd.DeletedPhotos)+
		len(upd.LakeRecords)+len(upd.MountainRecords)+len(upd.IslandRecords) == 0 {
		return applied, nil
	}
	data, found, err := GetAlbumMeta(tx, uid)
	if err != nil {
		return applied, err
	}
	var album CloudAlbum
	if found {
		if err := json.Unmarshal([]byte(data), &album); err != nil {
			return applied, err
		}
	}
	if album.Guide == nil {
		album.Guide = make(map[string]int)
	}
	for key, value := range upd.Guide {
		if value > album.Guide[key] {
			applied.Guide++
		}
		if prior, present := album.Guide[key]; !present || value > prior {
			album.Guide[key] = value
		}
	}
	album.mergePhotos(upd, &applied)
	album.LakeRecords = cloudRecordUnion(album.LakeRecords, upd.LakeRecords)
	album.MountainRecords = cloudRecordUnion(album.MountainRecords, upd.MountainRecords)
	album.IslandRecords = cloudRecordUnion(album.IslandRecords, upd.IslandRecords)
	var bits [speciesCount]int
	for i, records := range [][]int{upd.LakeRecords, upd.MountainRecords, upd.IslandRecords} {
		for _, bird := range records {
			bits[bird] |= 1 << i
		}
	}
	entries := make([]CloudBird, 0)
	for bird, site := range bits {
		if site != 0 {
			entries = append(entries, CloudBird{Bird: bird, Site: site})
		}
	}
	applied.Records, err = MergeJournalIntoAccount(tx, uid, entries)
	if err != nil {
		return AlbumApplied{}, err
	}
	// A stored snapshot always includes the album collections, even when empty.
	raw, err := json.Marshal(struct {
		Guide           map[string]int `json:"guide"`
		LakeRecords     []int          `json:"lakeRecords"`
		IslandRecords   []int          `json:"islandRecords"`
		MountainRecords []int          `json:"mountainRecords"`
		Photos          []CloudPhoto   `json:"photos"`
		DeletedPhotos   []string       `json:"deletedPhotos"`
	}{album.Guide, album.LakeRecords, album.IslandRecords, album.MountainRecords, album.Photos, album.DeletedPhotos})
	if err != nil {
		return AlbumApplied{}, err
	}
	if err := PutAlbumMeta(tx, uid, string(raw), now); err != nil {
		return AlbumApplied{}, err
	}
	return applied, nil
}

func cloudRecordUnion(previous, update []int) []int {
	records := append(append(make([]int, 0, len(previous)+len(update)), previous...), update...)
	slices.Sort(records)
	return slices.Compact(records)
}

func (album *CloudAlbum) mergePhotos(upd CloudAlbum, applied *AlbumApplied) {
	tombstones := append([]string{}, album.DeletedPhotos...)
	deleted := make(map[string]bool, len(tombstones)+len(upd.DeletedPhotos))
	for _, id := range tombstones {
		deleted[id] = true
	}
	for _, id := range upd.DeletedPhotos {
		if !deleted[id] {
			deleted[id] = true
			tombstones = append(tombstones, id)
			applied.DeletedPhotos++
		}
	}
	photos := make(map[string]CloudPhoto, len(album.Photos)+len(upd.Photos))
	for _, p := range album.Photos {
		if !deleted[p.ID] {
			photos[p.ID] = p
		}
	}
	upserted := make(map[string]bool, len(upd.Photos))
	for _, p := range upd.Photos {
		if !deleted[p.ID] {
			photos[p.ID] = p
			upserted[p.ID] = true
		}
	}
	applied.Photos = len(upserted)
	album.Photos = make([]CloudPhoto, 0, len(photos))
	for _, p := range photos {
		album.Photos = append(album.Photos, p)
	}
	slices.SortFunc(album.Photos, func(a, b CloudPhoto) int {
		var at, bt int64
		if a.Time != nil {
			at = *a.Time
		}
		if b.Time != nil {
			bt = *b.Time
		}
		switch {
		case at > bt:
			return -1
		case at < bt:
			return 1
		default:
			return strings.Compare(b.ID, a.ID)
		}
	})
	album.Photos = album.Photos[:min(36, len(album.Photos))]
	album.DeletedPhotos = tombstones[max(0, len(tombstones)-64):]
}

type CloudConfig struct {
	Enabled                   bool
	IdentityMode              string
	RelaySecret               string
	LinkPepper                []byte
	SessionTTL                time.Duration
	WXAppID, WXSecret         string
	OpenIDHeader, RelayHeader string
}

func LoadCloudConfigFromEnv() (CloudConfig, error) {
	c := CloudConfig{
		IdentityMode: "gateway",
		SessionTTL:   168 * time.Hour,
		OpenIDHeader: "X-Cloud-Wechat-OpenID",
		RelayHeader:  "X-Cloud-Relay-Secret",
	}
	if raw := os.Getenv("CLOUD_SAVE_ENABLED"); raw != "" {
		on, err := strconv.ParseBool(raw)
		if err != nil {
			return c, errors.New("invalid CLOUD_SAVE_ENABLED")
		}
		c.Enabled = on
	}
	if !c.Enabled {
		return c, nil
	}
	if mode := os.Getenv("CLOUD_IDENTITY_MODE"); mode != "" {
		if mode != "gateway" && mode != "code2session" {
			return c, errors.New("invalid CLOUD_IDENTITY_MODE")
		}
		c.IdentityMode = mode
	}
	if ttl := os.Getenv("CLOUD_SESSION_TTL"); ttl != "" {
		value, err := time.ParseDuration(ttl)
		if err != nil || value < time.Second {
			return c, errors.New("invalid CLOUD_SESSION_TTL")
		}
		c.SessionTTL = value
	}
	c.RelaySecret = os.Getenv("CLOUD_RELAY_SECRET")
	c.LinkPepper = []byte(os.Getenv("CLOUD_LINK_PEPPER"))
	c.WXAppID, c.WXSecret = os.Getenv("WX_APPID"), os.Getenv("WX_SECRET")
	return c, nil
}
