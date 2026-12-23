package main

import (
	"database/sql"
	"strings"
)

// The wire format accepts only released IDs. Reserve storage independently
// so future content packs do not require another SQLite migration.
const speciesCount = 420

// Runs inside prepareAccountDB's transaction on both account schema lines.
// These four leaf tables have no inbound foreign keys or secondary indexes.
func widenBirdIDs(tx *sql.Tx) error {
	for _, table := range []string{"journal", "journal_backup", "room_species", "room_match_birds"} {
		var ddl string
		err := tx.QueryRow("SELECT sql FROM sqlite_master WHERE type='table' AND name=?", table).Scan(&ddl)
		if err == sql.ErrNoRows {
			continue
		}
		if err != nil {
			return err
		}
		if !strings.Contains(ddl, "bird BETWEEN 0 AND 359") {
			continue
		}
		if _, err = tx.Exec("ALTER TABLE " + table + " RENAME TO " + table + "_before420"); err != nil {
			return err
		}
		if _, err = tx.Exec(strings.Replace(ddl, "bird BETWEEN 0 AND 359", "bird BETWEEN 0 AND 1023", 1)); err != nil {
			return err
		}
		if _, err = tx.Exec("INSERT INTO " + table + " SELECT * FROM " + table + "_before420"); err != nil {
			return err
		}
		if _, err = tx.Exec("DROP TABLE " + table + "_before420"); err != nil {
			return err
		}
	}
	return nil
}
