//go:build cgo

package main

import (
	"database/sql"
	"net/http"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"
)

func TestIslandJournalUpgrade(t *testing.T) {
	path := filepath.Join(t.TempDir(), "legacy.db")
	db, err := sql.Open("sqlite3", path+"?_foreign_keys=on")
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	token := strings.Repeat("a", 64)
	legacy := strings.ReplaceAll(schema, "site BETWEEN 0 AND 7", "site BETWEEN 0 AND 3")
	if _, err = db.Exec(legacy+`
	 INSERT INTO accounts(uid,login,nickname,generation,salt,secret,recovery,created)
	 VALUES(1,'birder','湖畔',2,X'00',X'00',X'00',0);
	 INSERT INTO account_preferences(uid,skin) VALUES(1,'lake');
	 INSERT INTO journal VALUES (1,0,72,1),(1,2,94,2);
	 INSERT INTO journal_resets VALUES (1,2);
	 INSERT INTO journal_backup VALUES (1,0,85,2),(1,9,93,3);
	 INSERT INTO sessions VALUES(?,1,?);`, digest(token), time.Now().Add(time.Hour).Unix()); err != nil {
		t.Fatal(err)
	}
	if err = db.Close(); err != nil {
		t.Fatal(err)
	}
	reopen := func() *testAccount {
		c := accountFixture(t, path)
		c.cookie = &http.Cookie{Name: localSession, Value: token}
		return c
	}
	c := reopen()
	s := c.call("me", "", 200)
	if s.User == nil || s.User.Preferences.Skin != "lake" || s.User.Generation != 2 || !s.User.CanUndo ||
		!reflect.DeepEqual(s.Birds, []birdRecord{{0, 72, 1}, {2, 94, 2}}) {
		t.Fatalf("lost account or active journal: %+v", s.Birds)
	}
	// Same bird, lower island score: the island flag must still be recorded.
	c.call("journal", `{"uid":1,"generation":2,"birds":[{"bird":0,"score":61,"site":4},{"bird":1,"score":90,"site":4}]}`, 200)
	got := c.call("undo", `{"uid":1,"generation":2}`, 200)
	want := []birdRecord{{0, 85, 7}, {1, 90, 4}, {2, 94, 2}, {9, 93, 3}}
	if !reflect.DeepEqual(got.Birds, want) || got.User.Count != 0 {
		t.Fatalf("lost sites, prior high scores or altered race count: %+v", got.Birds)
	}
	c.call("reset", `{"uid":1,"generation":2}`, 200)
	if err = c.a.Close(); err != nil {
		t.Fatal(err)
	}
	got = reopen().call("undo", `{"uid":1,"generation":3}`, 200)
	if !reflect.DeepEqual(got.Birds, want) {
		t.Fatalf("lost island progress on restart: %+v", got.Birds)
	}
}

func TestJournalUpgradeRollback(t *testing.T) {
	db, err := sql.Open("sqlite3", ":memory:")
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	// A conflicting table makes the second rename fail after the first.
	if _, err = db.Exec(`CREATE TABLE journal(score INTEGER); INSERT INTO journal VALUES(97);
	 CREATE TABLE journal_backup(score INTEGER); CREATE TABLE journal_backup_v0(score INTEGER)`); err != nil {
		t.Fatal(err)
	}
	if err = prepareAccountDB(db); err == nil {
		t.Fatal("upgrade unexpectedly succeeded")
	}
	var score, version int
	if err = db.QueryRow("SELECT score FROM journal").Scan(&score); err != nil || score != 97 {
		t.Fatalf("partial journal migration: %d %v", score, err)
	}
	if err = db.QueryRow("PRAGMA user_version").Scan(&version); err != nil || version != 0 {
		t.Fatalf("version marker advanced: %d %v", version, err)
	}
}
