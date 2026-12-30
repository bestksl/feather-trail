// Optional storage for a single game server. Photos stay in the browser.
// A local journal upload and a multiplayer sighting never share a table.
package main

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"database/sql"
	"encoding/base32"
	"encoding/hex"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	_ "github.com/mattn/go-sqlite3"
	"golang.org/x/crypto/argon2"
)

const sessionDuration = 365 * 24 * time.Hour
const renewalWindow = sessionDuration - 7*24*time.Hour
const schema = `
CREATE TABLE IF NOT EXISTS accounts (
 uid INTEGER PRIMARY KEY AUTOINCREMENT,
 login TEXT NOT NULL UNIQUE COLLATE NOCASE,
 nickname TEXT NOT NULL,
 listed INTEGER NOT NULL DEFAULT 0,
 generation INTEGER NOT NULL DEFAULT 1,
 salt BLOB NOT NULL, secret BLOB NOT NULL, recovery BLOB NOT NULL,
 created INTEGER NOT NULL
);
-- This opt-in only controls nickname display on the journal leaderboard.
-- It is independent of live race participation.
CREATE TABLE IF NOT EXISTS journal_rank_opt_in (
 uid INTEGER PRIMARY KEY REFERENCES accounts(uid) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS park_driver (
 uid INTEGER PRIMARY KEY REFERENCES accounts(uid) ON DELETE CASCADE,
 version INTEGER NOT NULL, signed_ms INTEGER NOT NULL, stop_ms INTEGER NOT NULL DEFAULT 0
);
-- This random namespace is a stable local album identifier, not a credential.
CREATE TABLE IF NOT EXISTS account_preferences (
 uid INTEGER PRIMARY KEY REFERENCES accounts(uid) ON DELETE CASCADE,
 album_key TEXT NOT NULL UNIQUE DEFAULT (lower(hex(randomblob(16)))),
 body TEXT NOT NULL DEFAULT '', optic TEXT NOT NULL DEFAULT '',
 sight TEXT NOT NULL DEFAULT '', skin TEXT NOT NULL DEFAULT ''
);
INSERT INTO account_preferences(uid)
 SELECT uid FROM accounts a WHERE NOT EXISTS
 (SELECT 1 FROM account_preferences p WHERE p.uid=a.uid);
CREATE TABLE IF NOT EXISTS sessions (
 token BLOB PRIMARY KEY NOT NULL,
 uid INTEGER NOT NULL REFERENCES accounts(uid) ON DELETE CASCADE,
 expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires);
CREATE INDEX IF NOT EXISTS session_uid ON sessions(uid);
-- A device can recover only the session to which it was bound. Logout,
-- credential recovery and session expiry cleanup also drop its binding.
CREATE TABLE IF NOT EXISTS session_devices (
 token BLOB PRIMARY KEY NOT NULL REFERENCES sessions(token) ON DELETE CASCADE ON UPDATE CASCADE,
 public_key BLOB NOT NULL UNIQUE,
 challenge BLOB, deadline INTEGER NOT NULL DEFAULT 0
);
-- Site flags accumulate independently of the best score: 1 lake, 2 mountain, 4 island.
CREATE TABLE IF NOT EXISTS journal (
 uid INTEGER NOT NULL REFERENCES accounts(uid) ON DELETE CASCADE,
 bird INTEGER NOT NULL CHECK (bird BETWEEN 0 AND 1023),
 score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 100),
 site INTEGER NOT NULL CHECK (site BETWEEN 0 AND 7),
 PRIMARY KEY (uid,bird)
);
-- A reset holds one complete prior round, including birds from other devices.
-- The marker also represents an empty prior round and is consumed on undo.
CREATE TABLE IF NOT EXISTS journal_resets (
 uid INTEGER PRIMARY KEY REFERENCES accounts(uid) ON DELETE CASCADE,
 generation INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS journal_backup (
 uid INTEGER NOT NULL REFERENCES journal_resets(uid) ON DELETE CASCADE,
 bird INTEGER NOT NULL CHECK (bird BETWEEN 0 AND 1023),
 score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 100),
 site INTEGER NOT NULL CHECK (site BETWEEN 0 AND 7),
 PRIMARY KEY (uid,bird)
);
-- Only the Go room server writes these rows. The game client still
-- reports its own sightings, so this board is for casual play.
CREATE TABLE IF NOT EXISTS room_species (
 uid INTEGER NOT NULL REFERENCES accounts(uid) ON DELETE CASCADE,
 bird INTEGER NOT NULL CHECK (bird BETWEEN 0 AND 1023),
 match_id TEXT NOT NULL,
 seen INTEGER NOT NULL,
 PRIMARY KEY (uid,bird)
);` + matchSchema

type accounts struct {
	webOnly  bool // A v1 database has no cloud revision table.
	db       *sql.DB
	file     os.FileInfo
	hashing  chan struct{}
	mu       sync.Mutex
	attempts map[string]attemptWindow
}
type accountUser struct {
	ID           int64              `json:"id"`
	Name         string             `json:"name"`
	Login        string             `json:"login"`
	Public       bool               `json:"public"`
	JournalRank  bool               `json:"journalRank"`
	Count        int                `json:"count"` // Distinct species in live races, retained for existing clients.
	JournalCount int                `json:"journalCount"`
	Generation   int64              `json:"generation"`
	CanUndo      bool               `json:"canUndo"`
	AlbumKey     string             `json:"albumKey"`
	RoadPermit   int                `json:"roadPermit,omitempty"`
	Preferences  accountPreferences `json:"preferences"`
	digest       []byte
}
type accountPreferences struct {
	Body  string `json:"body"`
	Optic string `json:"optic"`
	Sight string `json:"sight"`
	Skin  string `json:"skin"`
}
type birdRecord struct {
	Bird  int `json:"bird"`
	Score int `json:"score"`
	Site  int `json:"site"`
}
type accountState struct {
	DeviceKey []byte       `json:"deviceKey,omitempty"`
	Enabled   bool         `json:"enabled"`
	User      *accountUser `json:"user"`
	Birds     []birdRecord `json:"birds"`
	Code      string       `json:"code,omitempty"`
}

// Resolve both directories before SQLite creates the database and its sidecars.
// Checking ancestor identities also handles case-insensitive volumes.
func checkAccountLocation(static, database string) error {
	if static == "" || database == "" || database == ":memory:" {
		return nil
	}
	root, err := os.Stat(static)
	if err != nil {
		return err
	}
	db, err := filepath.Abs(database)
	if err != nil {
		return err
	}
	if f, err := os.Lstat(db); err == nil && !f.Mode().IsRegular() {
		return errors.New("-db must be a regular file, not a symlink")
	}
	parent, err := filepath.EvalSymlinks(filepath.Dir(db))
	if err != nil {
		return err
	}
	for {
		info, err := os.Stat(parent)
		if err != nil {
			return err
		}
		if os.SameFile(root, info) {
			return errors.New("-db must be outside the -static directory")
		}
		if filepath.Dir(parent) == parent {
			return nil
		}
		parent = filepath.Dir(parent)
	}
}

// Block aliases in the opposite direction as well. An allowed static path
// must not be a link to the database, even if created after startup.
func (a *accounts) safeStaticFile(root, path string) bool {
	if path == "/" {
		path = "/index.html"
	}
	var info os.FileInfo
	for _, part := range strings.Split(strings.TrimPrefix(path, "/"), "/") {
		root = filepath.Join(root, part)
		var err error
		info, err = os.Lstat(root)
		if err != nil || info.Mode()&os.ModeSymlink != 0 {
			return false
		}
	}
	return info.Mode().IsRegular() && (a.file == nil || !os.SameFile(info, a.file))
}

// Upgrade the journal and add cloud storage in one transaction, including
// the version marker. Earlier databases may have a journal but no undo feature.
func prepareAccountDB(db *sql.DB) error {
	return prepareAccountSchema(db, true)
}

// Keep v1 compatible with web-only deployments and their existing readers.
// In particular, the optional v2 challenge index requires SQLite >= 3.8.
// Never downgrade a store that has already been migrated.
func prepareAccountSchema(db *sql.DB, enableCloud bool) error {
	tx, err := db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var version int
	if err = tx.QueryRow("PRAGMA user_version").Scan(&version); err != nil {
		return err
	}
	if version > 2 {
		return fmt.Errorf("unsupported account schema version %d", version)
	}
	var prior []string
	if version == 0 {
		for _, table := range []string{"journal", "journal_backup"} {
			var exists bool
			if err = tx.QueryRow("SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name=?)", table).Scan(&exists); err != nil {
				return err
			}
			if !exists {
				continue
			}
			if _, err = tx.Exec("ALTER TABLE " + table + " RENAME TO " + table + "_v0"); err != nil {
				return err
			}
			prior = append(prior, table)
		}
	}
	if err = widenBirdIDs(tx); err != nil {
		return err
	}
	if _, err = tx.Exec(schema); err != nil {
		return err
	}
	for _, table := range prior {
		if _, err = tx.Exec("INSERT INTO " + table + "(uid,bird,score,site) SELECT uid,bird,score,site FROM " + table + "_v0"); err != nil {
			return err
		}
		if _, err = tx.Exec("DROP TABLE " + table + "_v0"); err != nil {
			return err
		}
	}
	if version == 0 && !enableCloud {
		if _, err = tx.Exec("PRAGMA user_version = 1"); err != nil {
			return err
		}
	}
	if version < 2 && enableCloud {
		if _, err = tx.Exec(cloudSchema); err != nil {
			return err
		}
		if _, err = tx.Exec("PRAGMA user_version = 2"); err != nil {
			return err
		}
	}
	return tx.Commit()
}

func openAccounts(path string) (*accounts, error) {
	return openServerAccounts(path, true)
}

func openServerAccounts(path string, enableCloud bool) (*accounts, error) {
	if path == "" {
		return nil, errors.New("empty account database path")
	}
	dsn := ":memory:?_foreign_keys=on"
	if path != ":memory:" {
		abs, err := filepath.Abs(path)
		if err != nil {
			return nil, err
		}
		// Refuse symlinks and special files. A newly created file should not
		// inherit permissive defaults from the process umask.
		st, err := os.Lstat(abs)
		if errors.Is(err, os.ErrNotExist) {
			f, err := os.OpenFile(abs, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
			if err != nil {
				return nil, err
			}
			if err = f.Close(); err != nil {
				return nil, err
			}
		} else if err != nil {
			return nil, err
		} else if !st.Mode().IsRegular() {
			return nil, errors.New("expected a regular account database file")
		}
		u := url.URL{Scheme: "file", Path: abs}
		dsn = u.String() + "?_foreign_keys=on&_journal_mode=WAL&_synchronous=FULL&_busy_timeout=2500"
	}
	db, err := sql.Open("sqlite3", dsn)
	if err != nil {
		return nil, err
	}
	// Keep serial transactions short. Password derivation and network I/O
	// both run outside transactions.
	db.SetMaxOpenConns(1)
	if err = prepareAccountSchema(db, enableCloud); err != nil {
		db.Close()
		return nil, fmt.Errorf("open account database (requires SQLite and CGO): %w", err)
	}
	var version int
	if err = db.QueryRow("PRAGMA user_version").Scan(&version); err != nil {
		db.Close()
		return nil, err
	}
	a := &accounts{db: db, webOnly: version == 1, hashing: make(chan struct{}, 2), attempts: make(map[string]attemptWindow)}
	if path != ":memory:" {
		if a.file, err = os.Stat(path); err != nil {
			db.Close()
			return nil, err
		}
	}
	return a, nil
}
func (a *accounts) Close() error { return a.db.Close() }

type fetchSingle interface{ QueryRow(string, ...any) *sql.Row }

const accountUserColumns = `a.uid,a.nickname,a.login,a.listed,
   EXISTS(SELECT 1 FROM journal_rank_opt_in r WHERE r.uid=a.uid),a.generation,
   EXISTS(SELECT 1 FROM journal_resets j WHERE j.uid=a.uid AND j.generation=a.generation),
   p.album_key,p.body,p.optic,p.sight,p.skin,
   (SELECT count(*) FROM room_species r WHERE r.uid=a.uid)`

func accountFor(q fetchSingle, token []byte) (*accountUser, error) {
	if len(token) == 0 {
		return nil, nil
	}
	row := q.QueryRow(`SELECT `+accountUserColumns+`
   FROM sessions s JOIN accounts a USING(uid) JOIN account_preferences p USING(uid)
   WHERE s.token=? AND s.expires>?`, token, time.Now().Unix())
	return scanAccountUser(row, token)
}

func scanAccountUser(row *sql.Row, token []byte) (*accountUser, error) {
	u := &accountUser{digest: token, RoadPermit: permitVersion}
	p := &u.Preferences
	err := row.Scan(&u.ID, &u.Name, &u.Login, &u.Public, &u.JournalRank, &u.Generation, &u.CanUndo,
		&u.AlbumKey, &p.Body, &p.Optic, &p.Sight, &p.Skin, &u.Count)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return u, nil
}
func (a *accounts) user(req *http.Request) *accountUser {
	if a == nil {
		return nil
	}
	u, _ := accountFor(a.db, sessionDigest(req))
	return u
}
func (a *accounts) record(who *accountUser, matchID string, bird int, team ...int) error {
	if a == nil || who == nil {
		return nil
	}
	if matchID == "" || len(matchID) > 128 || bird < 0 || bird >= speciesCount ||
		len(team) > 1 || len(team) == 1 && (team[0] < 0 || team[0] > 1) {
		return errors.New("invalid match sighting")
	}
	// A shot counts toward the lifetime board and the current match together.
	// Check revocation even when a socket survives a logout.
	tx, err := a.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	now := time.Now().Unix()
	result, err := tx.Exec(`INSERT INTO room_species(uid,bird,match_id,seen)
 SELECT uid,?,?,? FROM sessions WHERE token=? AND uid=? AND expires>?
 ON CONFLICT(uid,bird) DO UPDATE SET uid=excluded.uid`, bird, matchID, now, who.digest, who.ID, now)
	if err != nil {
		return err
	}
	// A legitimate repeat still matches one row, preserving the original
	// match and timestamp. A revoked session cannot select any row.
	if n, err := result.RowsAffected(); err != nil {
		return err
	} else if n == 0 {
		return errors.New("expired player session")
	}
	if len(team) == 1 {
		if err := recordMatchBird(tx, matchID, who.ID, team[0], bird, now); err != nil {
			return err
		}
	}
	return tx.Commit()
}
func snapshot(tx *sql.Tx, token []byte) (accountState, error) {
	out := accountState{Enabled: true, Birds: []birdRecord{}}
	u, err := accountFor(tx, token)
	if err != nil || u == nil {
		return out, err
	}
	out.User = u
	rows, err := tx.Query("SELECT bird,score,site FROM journal WHERE uid=? ORDER BY bird", u.ID)
	if err != nil {
		return out, err
	}
	defer rows.Close()
	for rows.Next() {
		var b birdRecord
		if err := rows.Scan(&b.Bird, &b.Score, &b.Site); err != nil {
			return out, err
		}
		out.Birds = append(out.Birds, b)
	}
	u.JournalCount = len(out.Birds)
	return out, rows.Err()
}

type rankEntry struct {
	ID    int64  `json:"id,omitempty"`
	Rank  int    `json:"rank"`
	Name  string `json:"name,omitempty"`
	Count int    `json:"count"`
	Me    bool   `json:"me"`
}
type leaderboard struct {
	Participating bool        `json:"participating"`
	NameVisible   bool        `json:"nameVisible"`
	Board         string      `json:"board"`
	Enabled       bool        `json:"enabled"`
	Rows          []rankEntry `json:"rows"`
	Mine          *rankEntry  `json:"mine"`
}

// A journal entry contributes to the distribution even when its owner
// has never shared a nickname. Do not return identifiers for public rows.
func journalName(name string) string {
	r := []rune(name)
	switch len(r) {
	case 0, 1:
		return "匿名鸟友"
	case 2:
		return string(r[:1]) + "***"
	default:
		return string(r[:1]) + "***" + string(r[len(r)-1:])
	}
}

func boardFor(tx *sql.Tx, token []byte, journal bool) (leaderboard, error) {
	out := leaderboard{Board: "race", Enabled: true, Rows: []rankEntry{}}
	u, err := accountFor(tx, token)
	if err != nil {
		return out, err
	}
	var me int64
	if u != nil {
		me = u.ID
		out.Mine = &rankEntry{ID: me, Me: true}
		if journal {
			out.Participating = true
			out.NameVisible = u.JournalRank
		} else {
			out.Participating = u.Public
			out.Mine.Name = u.Name
			out.Mine.Count = u.Count
		}
	}
	totals := `SELECT a.uid,a.nickname,count(*) AS n FROM room_species r
   JOIN accounts a USING(uid) WHERE a.listed=1 GROUP BY a.uid`
	if journal {
		// One row per (uid, bird), regardless of map or number of photos.
		// Aggregate all journals. Mask private names before they leave SQLite.
		out.Board = "journal"
		totals = `SELECT j.uid,CASE WHEN r.uid IS NULL THEN '' ELSE a.nickname END AS nickname,j.n
   FROM (SELECT uid,count(*) AS n FROM journal GROUP BY uid) j
   JOIN accounts a USING(uid) LEFT JOIN journal_rank_opt_in r USING(uid)`
	}
	rows, err := tx.Query(`WITH totals AS (`+totals+`), ranked AS (
   SELECT *, rank() OVER(ORDER BY n DESC) AS pos FROM totals
 )
 SELECT uid,nickname,n,pos FROM ranked WHERE ? OR pos<=100 OR uid=?
 ORDER BY pos,uid`, journal, me)
	if err != nil {
		return out, err
	}
	defer rows.Close()
	for rows.Next() {
		var row rankEntry
		if err := rows.Scan(&row.ID, &row.Name, &row.Count, &row.Rank); err != nil {
			return out, err
		}
		row.Me = row.ID == me
		if row.Me {
			own := row
			own.Name = u.Name
			out.Mine = &own
		}
		// Only the caller's own account check needs an ID.
		row.ID = 0
		if journal {
			row.Name = journalName(row.Name)
		}
		if journal || len(out.Rows) < 100 {
			out.Rows = append(out.Rows, row)
		}
	}
	return out, rows.Err()
}

var loginPattern = regexp.MustCompile(`^[a-zA-Z0-9_-]{3,24}$`)

func digest(s string) []byte {
	sum := sha256.Sum256([]byte(s))
	return sum[:]
}
func randomBytes(n int) ([]byte, error) {
	b := make([]byte, n)
	_, err := rand.Read(b)
	return b, err
}
func derive(password string, salt []byte) []byte {
	return argon2.IDKey([]byte(password), salt, 2, 19*1024, 1, 32)
}

type credential struct {
	uid                 int64
	salt, key, expected []byte
	code                string
}

// prepareCredential authenticates without holding the single SQLite connection.
// DB writes later re-check the old verifier so a concurrent password reset wins.
func (a *accounts) prepareCredential(op string, in accountInput) (credential, error) {
	var c credential
	if !loginPattern.MatchString(in.Login) {
		return c, badInput("登录名限 3–24 位英文字母、数字、短横线和下划线。")
	}
	n := utf8.RuneCountInString(in.Password)
	if n < 8 || n > 128 || strings.TrimSpace(in.Password) == "" {
		return c, badInput("密码长度为 8–128 个字符。")
	}
	select {
	case a.hashing <- struct{}{}:
		defer func() { <-a.hashing }()
	default:
		return c, rateError
	}
	if op != "register" {
		var recovery []byte
		err := a.db.QueryRow("SELECT uid,salt,secret,recovery FROM accounts WHERE login=?", in.Login).Scan(&c.uid, &c.salt, &c.expected, &recovery)
		if err != nil && !errors.Is(err, sql.ErrNoRows) {
			return c, err
		}
		if op == "login" {
			if c.uid == 0 {
				c.salt = make([]byte, 16)
			}
			check := derive(in.Password, c.salt)
			if subtle.ConstantTimeCompare(check, c.expected) != 1 || c.uid == 0 {
				return c, credentialsError
			}
			return c, nil
		}
		if c.uid == 0 || subtle.ConstantTimeCompare(recovery, digest(strings.ToUpper(strings.TrimSpace(in.Code)))) != 1 {
			return c, credentialsError
		}
		c.expected = recovery
	}
	if op == "register" && !namePattern.MatchString(in.Name) {
		return c, badInput(reasons["name"])
	}
	salt, err := randomBytes(16)
	if err != nil {
		return c, err
	}
	code, err := randomBytes(16)
	if err != nil {
		return c, err
	}
	c.code = base32.StdEncoding.WithPadding(base32.NoPadding).EncodeToString(code)
	c.salt, c.key = salt, derive(in.Password, salt)
	return c, nil
}
func (a *accounts) newSession(tx *sql.Tx, op string, in accountInput, c credential) (string, error) {
	switch op {
	case "register":
		result, err := tx.Exec(`INSERT INTO accounts(login,nickname,salt,secret,recovery,created)
       VALUES(?,?,?,?,?,?) ON CONFLICT(login) DO NOTHING`, in.Login, in.Name, c.salt, c.key, digest(c.code), time.Now().Unix())
		if err != nil {
			return "", err
		}
		if n, err := result.RowsAffected(); err != nil {
			return "", err
		} else if n == 0 {
			return "", conflict("登录名已使用，请换一个。")
		}
		c.uid, err = result.LastInsertId()
		if err != nil {
			return "", err
		}
		if _, err = tx.Exec("INSERT INTO account_preferences(uid) VALUES(?)", c.uid); err != nil {
			return "", err
		}
		if !a.webOnly {
			if _, err = tx.Exec("INSERT INTO cloud_revisions(uid) VALUES(?)", c.uid); err != nil {
				return "", err
			}
		}
	case "recover":
		result, err := tx.Exec("UPDATE accounts SET salt=?,secret=?,recovery=? WHERE uid=? AND recovery=?", c.salt, c.key, digest(c.code), c.uid, c.expected)
		if err != nil {
			return "", err
		}
		if n, err := result.RowsAffected(); err != nil {
			return "", err
		} else if n != 1 {
			return "", credentialsError
		}
		if _, err = tx.Exec("DELETE FROM sessions WHERE uid=?", c.uid); err != nil {
			return "", err
		}
	case "login":
		var match int
		if err := tx.QueryRow("SELECT count(*) FROM accounts WHERE uid=? AND secret=?", c.uid, c.expected).Scan(&match); err != nil {
			return "", err
		}
		if match != 1 {
			return "", credentialsError
		}
	}
	raw, err := randomBytes(32)
	if err != nil {
		return "", err
	}
	token := hex.EncodeToString(raw)
	now := time.Now()
	if _, err = tx.Exec("DELETE FROM sessions WHERE expires<=?", now.Unix()); err != nil {
		return "", err
	}
	_, err = tx.Exec("INSERT INTO sessions(token,uid,expires) VALUES(?,?,?)", digest(token), c.uid, now.Add(sessionDuration).Unix())
	return token, err
}
