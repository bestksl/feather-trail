//go:build cgo

package main

import (
	"database/sql"
	"strings"
	"testing"
)

func TestSpeciesUpgrade420(t *testing.T) {
	db, err := sql.Open("sqlite3", ":memory:?_foreign_keys=on")
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	db.SetMaxOpenConns(1)
	_, err = db.Exec(strings.ReplaceAll(schema, "AND 1023", "AND 359") + `
 PRAGMA user_version=1;
 INSERT INTO accounts(uid,login,nickname,generation,salt,secret,recovery,created)
 VALUES(1,'birder','湖畔',2,X'00',X'00',X'00',0);
 INSERT INTO journal VALUES(1,359,87,7);
 INSERT INTO journal_resets VALUES(1,2);
 INSERT INTO journal_backup VALUES(1,359,70,4);
 INSERT INTO room_species VALUES(1,359,'spring',1);
 INSERT INTO room_matches(match_id) VALUES('spring');
 INSERT INTO room_participants VALUES(1,'spring',1);
 INSERT INTO room_match_birds VALUES(1,'spring',359,1);`)
	if err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 2; i++ {
		if err = prepareAccountDB(db); err != nil {
			t.Fatal(err)
		}
		if i == 0 {
			if _, err = db.Exec(`INSERT INTO journal VALUES(1,419,80,1);
 INSERT INTO journal_backup VALUES(1,419,81,3);
 INSERT INTO room_species VALUES(1,419,'spring',2);
 INSERT INTO room_match_birds VALUES(1,'spring',419,2);`); err != nil {
				t.Fatal(err)
			}
		}
		for _, table := range []string{"journal", "journal_backup", "room_species", "room_match_birds"} {
			var n int
			if err = db.QueryRow("SELECT count(*) FROM " + table + " WHERE uid=1 AND bird IN (359,419)").Scan(&n); err != nil || n != 2 {
				t.Fatalf("%s rows %d %v", table, n, err)
			}
		}
	}
}
