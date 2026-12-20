//go:build cgo

package main

import (
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"
)

func execCloudSQL(t *testing.T, db interface {
	Exec(string, ...any) (sql.Result, error)
}, query string, args ...any) {
	t.Helper()
	if _, err := db.Exec(query, args...); err != nil {
		t.Fatal(err)
	}
}

func requireCloudError(t *testing.T, err, want error) {
	t.Helper()
	if !errors.Is(err, want) {
		t.Fatalf("error = %v, want %v", err, want)
	}
}

func cloudTestTx(t *testing.T, a *accounts, work func(*sql.Tx)) {
	t.Helper()
	tx, err := a.db.Begin()
	requireCloudError(t, err, nil)
	defer tx.Rollback()
	work(tx)
	requireCloudError(t, tx.Commit(), nil)
}

func cloudLegacyDB(t *testing.T, path string, version int) *sql.DB {
	t.Helper()
	db, err := sql.Open("sqlite3", path+"?_foreign_keys=on&_journal_mode=WAL")
	requireCloudError(t, err, nil)
	db.SetMaxOpenConns(1)
	t.Cleanup(func() { db.Close() })
	execCloudSQL(t, db, string(loadCloudFixture(t, fmt.Sprintf("v%d-legacy.sql", version))))
	return db
}

func checkCloudVersion(t *testing.T, db *sql.DB, expected int) {
	t.Helper()
	var version int
	requireCloudError(t, db.QueryRow("PRAGMA user_version").Scan(&version), nil)
	if version != expected {
		t.Fatalf("database schema version = %d, want %d", version, expected)
	}
}

func TestCloudSQLiteMigration(t *testing.T) {
	t.Run("empty and future", func(t *testing.T) {
		f := accountFixture(t, ":memory:")
		checkCloudVersion(t, f.a.db, 2)
		execCloudSQL(t, f.a.db, "PRAGMA user_version=3")
		if prepareAccountDB(f.a.db) == nil {
			t.Fatal("accepted future schema version")
		}
		checkCloudVersion(t, f.a.db, 3)
	})
	for _, version := range []int{0, 1} {
		t.Run(fmt.Sprintf("v%d and reopen", version), func(t *testing.T) {
			path := filepath.Join(t.TempDir(), "old.db")
			legacy := cloudLegacyDB(t, path, version)
			const raw = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
			execCloudSQL(t, legacy, `CREATE TABLE sessions(token BLOB PRIMARY KEY NOT NULL,uid INTEGER NOT NULL
			  REFERENCES accounts(uid) ON DELETE CASCADE,expires INTEGER NOT NULL);
			  INSERT INTO sessions VALUES(?,7,?)`, digest(raw), time.Now().Add(time.Hour).Unix())
			requireCloudError(t, legacy.Close(), nil)
			c := accountFixture(t, path)
			checkCloudVersion(t, c.a.db, 2)
			c.cookie = &http.Cookie{Name: localSession, Value: raw}
			old := c.call("me", "", 200)
			if old.User.ID != 7 || old.User.Generation != 3 || !old.User.CanUndo || len(old.Birds) != 1 || old.User.AlbumKey == "" {
				t.Fatal("migration lost the legacy Web session, user or journal")
			}
			if version == 1 && (old.User.AlbumKey != "11111111111111111111111111111111" || old.User.Preferences.Skin != "pine" || old.Birds[0].Site != 5) {
				t.Fatal("migration changed v1 preferences, album key or island flags")
			}
			cloudTestTx(t, c.a, func(tx *sql.Tx) {
				r, found, err := GetCloudRevision(tx, 7)
				requireCloudError(t, err, nil)
				if !found || r.SchemaVersion != 1 || r.Revision != 0 || r.UpdatedAt != 0 || r.Generation != 3 {
					t.Fatalf("wrong backfill: %+v", r)
				}
			})
			got := c.call("undo", `{"uid":7,"generation":3}`, 200)
			if len(got.Birds) != 1 || got.Birds[0].Score != 88 || got.Birds[0].Site != 3+4*version {
				t.Fatal("migration lost undo data")
			}
			requireCloudError(t, c.a.Close(), nil)
			reopened := accountFixture(t, path)
			checkCloudVersion(t, reopened.a.db, 2)
			cloudTestTx(t, reopened.a, func(tx *sql.Tx) {
				s, err := LoadCloudSnapshot(tx, 7)
				requireCloudError(t, err, nil)
				if s.User.AlbumKey != old.User.AlbumKey || s.Revision != 1 || s.Generation != 3 ||
					string(s.Album) != emptyCloudAlbum || !reflect.DeepEqual(s.Journal, got.Birds) {
					t.Fatal("reopening changed cloud or legacy data")
				}
			})
		})
	}
}

func TestCloudSQLiteMigrationRollback(t *testing.T) {
	for _, version := range []int{0, 1} {
		t.Run(fmt.Sprintf("v%d", version), func(t *testing.T) {
			db := cloudLegacyDB(t, filepath.Join(t.TempDir(), "fail.db"), version)
			execCloudSQL(t, db, `CREATE TABLE cloud_revisions(uid INTEGER PRIMARY KEY REFERENCES accounts(uid),
			  schema_version INTEGER DEFAULT 1,revision INTEGER DEFAULT 0,updated_at INTEGER DEFAULT 0);
			  CREATE TRIGGER reject_backfill BEFORE INSERT ON cloud_revisions BEGIN SELECT RAISE(ABORT,'fixture'); END`)
			if prepareAccountDB(db) == nil {
				t.Fatal("migration ignored the backfill failure")
			}
			checkCloudVersion(t, db, version)
			var count int
			requireCloudError(t, db.QueryRow(`SELECT count(*) FROM sqlite_master
			  WHERE name IN ('account_identities','wechat_challenges','journal_v0','journal_backup_v0')`).Scan(&count), nil)
			if count != 0 {
				t.Fatal("partial migration survived rollback")
			}
			if version == 0 {
				if _, err := db.Exec("UPDATE journal SET site=4 WHERE uid=7"); err == nil {
					t.Fatal("v0 journal constraints changed after rollback")
				}
			}
			execCloudSQL(t, db, "DROP TABLE cloud_revisions")
			requireCloudError(t, prepareAccountDB(db), nil)
			checkCloudVersion(t, db, 2)
		})
	}
}

func TestCloudSQLiteBackupRestore(t *testing.T) {
	if _, err := exec.LookPath("sqlite3"); err != nil {
		t.Skip("SQLite CLI needed for operator backup script")
	}
	dir := t.TempDir()
	path, backup, restored := filepath.Join(dir, "legacy.sqlite"), filepath.Join(dir, "private backup.sqlite"), filepath.Join(dir, "restored.sqlite")
	legacy := cloudLegacyDB(t, path, 1)
	execCloudSQL(t, legacy, "UPDATE journal SET score=95 WHERE uid=7")
	if info, err := os.Stat(path + "-wal"); err != nil || info.Size() == 0 {
		t.Fatal("expected the source change to be in the open WAL")
	}
	copyDB := func(op, src, dst string) {
		t.Helper()
		cmd := exec.Command("sh", "../deploy/cloud-save-db.sh", op, src, dst)
		out, err := cmd.CombinedOutput()
		if err != nil {
			t.Fatalf("%s failed: %v: %s", op, err, out)
		}
	}
	copyDB("backup", path, backup)
	requireCloudError(t, legacy.Close(), nil)
	current := accountFixture(t, path)
	checkCloudVersion(t, current.a.db, 2)
	execCloudSQL(t, current.a.db, "DELETE FROM journal WHERE uid=7")
	copyDB("restore", backup, restored)
	restoredDB, err := sql.Open("sqlite3", restored)
	requireCloudError(t, err, nil)
	checkCloudVersion(t, restoredDB, 1)
	requireCloudError(t, restoredDB.Close(), nil)
	reopened := accountFixture(t, restored)
	cloudTestTx(t, reopened.a, func(tx *sql.Tx) {
		s, err := LoadCloudSnapshot(tx, 7)
		requireCloudError(t, err, nil)
		if s.Revision != 0 || len(s.Journal) != 1 || s.Journal[0].Score != 95 {
			t.Fatal("restored snapshot missed the WAL change")
		}
	})
	if err := exec.Command("sh", "../deploy/cloud-save-db.sh", "restore", backup, restored).Run(); err == nil {
		t.Fatal("restore overwrote an existing database")
	}
}

func TestCloudStoreBindingAndRevocation(t *testing.T) {
	f := newCloudFixture(t)
	cloudTestTx(t, f.a, func(tx *sql.Tx) {
		source, key, created, err := EnsureWechatAccount(tx, "wechat", f.openIDA, 100)
		requireCloudError(t, err, nil)
		again, againKey, createdAgain, err := EnsureWechatAccount(tx, "wechat", f.openIDA, 100)
		requireCloudError(t, err, nil)
		if !created || createdAgain || source != again || key == "" || key != againKey {
			t.Fatal("WeChat account mapping is unstable")
		}
		token1, token2 := hex.EncodeToString(digest("device-a")), hex.EncodeToString(digest("device-b"))
		requireCloudError(t, CreateWechatSession(tx, source, "wechat", f.openIDA, token1, 100, 200), nil)
		requireCloudError(t, CreateWechatSession(tx, source, "wechat", f.openIDA, token2, 100, 200), nil)
		_, err = GetWechatSession(tx, token2, 200)
		requireCloudError(t, err, ErrCloudExpired)
		code, err := GenerateLinkCode()
		requireCloudError(t, err, nil)
		pepper := []byte("test-fixture-pepper")
		first, err := HashLinkCode(pepper, " abcd-efgh ")
		requireCloudError(t, err, nil)
		same, err := HashLinkCode(pepper, "ABCDEFGH")
		requireCloudError(t, err, nil)
		if first != same {
			t.Fatal("short code normalization differs")
		}
		oldID, err := CreateWechatLinkChallenge(tx, "wechat", f.openIDA, first, 101, 180)
		requireCloudError(t, err, nil)
		hash, err := HashLinkCode(pepper, code)
		requireCloudError(t, err, nil)
		id, err := CreateWechatLinkChallenge(tx, "wechat", f.openIDA, hash, 102, 181)
		requireCloudError(t, err, nil)
		old, err := GetLinkChallenge(tx, oldID)
		requireCloudError(t, err, nil)
		if old.State != "cancelled" || old.CancelledAt == nil {
			t.Fatal("previous challenge was not cancelled")
		}
		_, err = ConsumeWechatLinkChallenge(tx, id, f.openIDA, 103)
		requireCloudError(t, err, ErrCloudNotConfirmed)
		_, err = ConfirmWechatLinkChallengeByCode(tx, hash, f.uidA, 103)
		requireCloudError(t, err, nil)
		c, err := ConfirmWechatLinkChallengeByCode(tx, hash, f.uidA, 104)
		requireCloudError(t, err, nil)
		if *c.WebConfirmedAt != 103 {
			t.Fatal("confirmation replay changed timestamps")
		}
		_, err = ConfirmWechatLinkChallengeByCode(tx, hash, f.uidB, 104)
		requireCloudError(t, err, ErrCloudChallengeTaken)
		_, err = ConsumeWechatLinkChallenge(tx, id, f.openIDB, 104)
		requireCloudError(t, err, ErrCloudForbidden)
		uid, err := ConsumeWechatLinkChallenge(tx, id, f.openIDA, 104)
		requireCloudError(t, err, nil)
		if uid != f.uidA {
			t.Fatal("wrong rebind target")
		}
		for _, token := range []string{token1, token2} {
			_, err := GetWechatSession(tx, token, 104)
			requireCloudError(t, err, ErrCloudRevoked)
		}
		_, err = ConsumeWechatLinkChallenge(tx, id, f.openIDA, 104)
		requireCloudError(t, err, ErrCloudChallengeUsed)
		requireCloudError(t, BindWechatIdentity(tx, "wechat", f.openIDA, f.uidB, 104), ErrCloudAlreadyBound)
		requireCloudError(t, BindWechatIdentity(tx, "wechat", f.openIDB, f.uidA, 104), ErrCloudAlreadyBound)
		r, _, err := GetCloudRevision(tx, f.uidA)
		requireCloudError(t, err, nil)
		if r.Revision != 1 {
			t.Fatal("binding changed Web revision")
		}
	})
	cloudTestTx(t, f.a, func(tx *sql.Tx) {
		source, _, _, err := EnsureWechatAccount(tx, "wechat", f.openIDB, 200)
		requireCloudError(t, err, nil)
		hash, err := HashLinkCode([]byte("test-fixture-pepper"), "23456789")
		requireCloudError(t, err, nil)
		id, err := CreateWechatLinkChallenge(tx, "wechat", f.openIDB, hash, 200, 300)
		requireCloudError(t, err, nil)
		_, err = ConfirmLinkChallenge(tx, id, f.uidB, 201)
		requireCloudError(t, err, nil)
		_, err = MergeJournalIntoAccount(tx, source, []CloudBird{{Bird: 9, Score: 80}})
		requireCloudError(t, err, nil)
		_, err = ConsumeWechatLinkChallenge(tx, id, f.openIDB, 202)
		requireCloudError(t, err, ErrCloudHasData)
		uid, _, found, err := AccountByWechatIdentity(tx, "wechat", f.openIDB)
		requireCloudError(t, err, nil)
		if !found || uid != source {
			t.Fatal("conflict changed source identity")
		}
	})
}

func TestCloudStoreAtomicReceiptAndForeignKeys(t *testing.T) {
	f := newCloudFixture(t)
	execCloudSQL(t, f.a.db, `CREATE TRIGGER reject_cloud_import BEFORE INSERT ON cloud_imports
	  BEGIN SELECT RAISE(ABORT,'fixture'); END`)
	tx, err := f.a.db.Begin()
	requireCloudError(t, err, nil)
	defer tx.Rollback()
	pine := "pine"
	_, err = ApplyPreferences(tx, f.uidA, PreferencesUpdate{Skin: &pine}, false, 300)
	requireCloudError(t, err, nil)
	_, err = MergeAlbumMeta(tx, f.uidA, CloudAlbum{LakeRecords: []int{18}}, 300)
	requireCloudError(t, err, nil)
	r, err := BumpCloudRevision(tx, f.uidA, 300)
	requireCloudError(t, err, nil)
	requireCloudError(t, PutCloudOp(tx, f.uidA, "fixture-op", "save", "hash", 200, r.Revision, r.Generation, "{}", 300), nil)
	if PutCloudImport(tx, f.uidA, "fixture-import", "fixture-source", "hash", r.Revision, r.Generation, "{}", 300) == nil {
		t.Fatal("expected receipt failure")
	}
	requireCloudError(t, tx.Rollback(), nil)
	execCloudSQL(t, f.a.db, "DROP TRIGGER reject_cloud_import")
	cloudTestTx(t, f.a, func(tx *sql.Tx) {
		s, err := LoadCloudSnapshot(tx, f.uidA)
		requireCloudError(t, err, nil)
		op, err := GetCloudOp(tx, f.uidA, "fixture-op")
		requireCloudError(t, err, nil)
		if op != nil || s.Revision != 1 || s.Preferences.Skin != "" || len(s.Journal) != 2 || string(s.Album) != emptyCloudAlbum {
			t.Fatal("failed receipt left data, revision or another receipt")
		}
		if err := PutCloudOp(tx, 9999, "fixture-op", "save", "hash", 200, 1, 1, "{}", 300); err == nil {
			t.Fatal("foreign key accepted orphan receipt")
		}
		for _, uid := range []int64{f.uidA, f.uidB} {
			requireCloudError(t, PutCloudOp(tx, uid, "fixture-op", "save", "hash", 200, 2, 1, "{}", 300), nil)
			requireCloudError(t, PutCloudImport(tx, uid, "fixture-import", "fixture-source", "hash", 2, 1, "{}", 300), nil)
			byID, err := GetCloudImport(tx, uid, "fixture-import")
			requireCloudError(t, err, nil)
			bySource, err := GetCloudImportBySource(tx, uid, "fixture-source")
			requireCloudError(t, err, nil)
			if byID == nil || !reflect.DeepEqual(byID, bySource) || byID.UID != uid {
				t.Fatal("inconsistent receipt lookup")
			}
		}
		requireCloudError(t, PutCloudOp(tx, f.uidA, "fixture-op", "save", "other", 200, 2, 1, "{}", 300), ErrCloudConflict)
		requireCloudError(t, PutCloudImport(tx, f.uidA, "other-import", "fixture-source", "hash", 2, 1, "{}", 300), ErrCloudConflict)
		execCloudSQL(t, tx, "DELETE FROM accounts WHERE uid=?", f.uidA)
		op, err = GetCloudOp(tx, f.uidA, "fixture-op")
		requireCloudError(t, err, nil)
		if op != nil {
			t.Fatal("deleting account did not cascade")
		}
	})
}

func TestCloudStoreAlbumAndPreferences(t *testing.T) {
	f := newCloudFixture(t)
	type legacy struct {
		CloudAlbum
		Settings struct{ Skin, Body, Lens, Sight string }
	}
	cloudTestTx(t, f.a, func(tx *sql.Tx) {
		var a legacy
		requireCloudError(t, json.Unmarshal(f.legacyA, &a), nil)
		_, err := MergeAlbumMeta(tx, f.uidA, CloudAlbum{}, 10)
		requireCloudError(t, err, nil)
		_, found, err := GetAlbumMeta(tx, f.uidA)
		requireCloudError(t, err, nil)
		if found {
			t.Fatal("empty album created a row")
		}
		merged, err := MergeAlbumMeta(tx, f.uidA, a.CloudAlbum, 11)
		requireCloudError(t, err, nil)
		if merged != (AlbumApplied{Guide: 3, Records: 2, Photos: 3}) {
			t.Fatalf("wrong merge counts: %+v", merged)
		}
		night, pine := "night", "pine"
		_, err = ApplyPreferences(tx, f.uidA, PreferencesUpdate{Skin: &pine}, false, 12)
		requireCloudError(t, err, nil)
		update := PreferencesUpdate{Skin: &night, Body: &a.Settings.Body, Optic: &a.Settings.Lens, Sight: &a.Settings.Sight}
		applied, err := ApplyPreferences(tx, f.uidA, update, true, 13)
		requireCloudError(t, err, nil)
		if !reflect.DeepEqual(applied, []string{"camera"}) {
			t.Fatalf("wrong preference groups applied: %v", applied)
		}
		applied, err = ApplyPreferences(tx, f.uidB, update, false, 14)
		requireCloudError(t, err, nil)
		if !reflect.DeepEqual(applied, []string{"skin", "camera"}) {
			t.Fatalf("wrong preference order: %v", applied)
		}
		id := a.Photos[0].ID
		merged, err = MergeAlbumMeta(tx, f.uidA, CloudAlbum{
			Photos: a.Photos, DeletedPhotos: []string{id, id}, Guide: map[string]int{"b18": 1},
		}, 15)
		requireCloudError(t, err, nil)
		if merged != (AlbumApplied{Photos: 2, DeletedPhotos: 1}) {
			t.Fatalf("wrong tombstone merge counts: %+v", merged)
		}
		// Evict 1 older tombstone, and keep stable time/id ordering at the 36 boundary.
		for batch := 0; batch < 2; batch++ {
			var update CloudAlbum
			for n := 0; n < 32; n++ {
				update.DeletedPhotos = append(update.DeletedPhotos, fmt.Sprintf("deleted-%d-%02d", batch, n))
				at := int64(2000000000000)
				update.Photos = append(update.Photos, CloudPhoto{ID: fmt.Sprintf("kept-%d-%02d", batch, n), Time: &at})
			}
			_, err = MergeAlbumMeta(tx, f.uidA, update, int64(16+batch))
			requireCloudError(t, err, nil)
		}
		s, err := LoadCloudSnapshot(tx, f.uidA)
		requireCloudError(t, err, nil)
		var album CloudAlbum
		requireCloudError(t, json.Unmarshal(s.Album, &album), nil)
		if len(album.Photos) != 36 || album.Photos[0].ID != "kept-1-31" || album.Photos[35].ID != "kept-0-28" ||
			len(album.DeletedPhotos) != 64 || album.DeletedPhotos[0] != "deleted-0-00" || album.Guide["b18"] != 2 ||
			s.Preferences.Skin != "pine" || s.Preferences.Optic != "640" {
			t.Fatal("album retention, sort, guide max or import preference failed")
		}
		badMM := 0
		name, gear, speed, note := strings.Repeat("鸟", 40), strings.Repeat("🪶", 48), strings.Repeat("光", 16), strings.Repeat("🪶<", 40)
		large := CloudPhoto{ID: strings.Repeat("a", 64), Name: &name, Body: &gear, Lens: &gear, Speed: &speed, Note: &note}
		if ValidateCloudAlbum(CloudAlbum{Photos: []CloudPhoto{{ID: "ok", MM: &badMM}}}) == nil ||
			ValidateCloudAlbum(CloudAlbum{Photos: []CloudPhoto{large}}) == nil ||
			ValidateCloudAlbum(CloudAlbum{Guide: map[string]int{"b01": 1}}) == nil ||
			ValidatePreferencesUpdate(PreferencesUpdate{Body: &pine}) == nil {
			t.Fatal("accepted explicitly invalid album metadata or incomplete preferences")
		}
	})
}
