package main

import (
	"database/sql"
	"errors"
	"time"
)

// Only the game server may finalize results. A shot accepted just before the
// deadline can reach SQLite on either side of the broadcast that ends play.
const matchSchema = `
CREATE TABLE IF NOT EXISTS room_matches (
 match_id TEXT PRIMARY KEY NOT NULL,
 ended INTEGER,
 seconds INTEGER CHECK (seconds IN (60,180,600)),
 blue INTEGER CHECK (blue BETWEEN 0 AND 360),
 red INTEGER CHECK (red BETWEEN 0 AND 360)
);
CREATE TABLE IF NOT EXISTS room_participants (
 uid INTEGER NOT NULL REFERENCES accounts(uid) ON DELETE CASCADE,
 match_id TEXT NOT NULL REFERENCES room_matches(match_id) ON DELETE CASCADE,
 team INTEGER NOT NULL CHECK (team IN (0,1)),
 PRIMARY KEY(uid,match_id)
);
CREATE INDEX IF NOT EXISTS participants_match ON room_participants(match_id);
CREATE TABLE IF NOT EXISTS room_match_birds (
 uid INTEGER NOT NULL,
 match_id TEXT NOT NULL,
 bird INTEGER NOT NULL CHECK (bird BETWEEN 0 AND 1023),
 seen INTEGER NOT NULL,
 PRIMARY KEY(uid,match_id,bird),
 FOREIGN KEY(uid,match_id) REFERENCES room_participants(uid,match_id) ON DELETE CASCADE
);`

type matchParticipant struct {
	Who  *accountUser
	Team int
}

type matchSummary struct {
	Match              string
	Ended              time.Time
	Seconds, Blue, Red int
	Players            []matchParticipant
}

func recordMatchBird(tx *sql.Tx, id string, uid int64, team, bird int, seen int64) error {
	if _, err := tx.Exec(`INSERT INTO room_matches(match_id) VALUES(?)
 ON CONFLICT(match_id) DO NOTHING`, id); err != nil {
		return err
	}
	// Keep the original team on a reconnect and deduplicate per person, not
	// per team. Two teammates can each have a record for the same species.
	if _, err := tx.Exec(`INSERT INTO room_participants(uid,match_id,team) VALUES(?,?,?)
 ON CONFLICT(uid,match_id) DO NOTHING`, uid, id, team); err != nil {
		return err
	}
	_, err := tx.Exec(`INSERT INTO room_match_birds(uid,match_id,bird,seen) VALUES(?,?,?,?)
 ON CONFLICT(uid,match_id,bird) DO NOTHING`, uid, id, bird, seen)
	return err
}

// Call outside the room lock with a snapshot of the final scores and roster.
// Players who left after a confirmed sighting already have a participant row.
func (a *accounts) finishMatch(s matchSummary) error {
	if a == nil {
		return nil
	}
	if s.Match == "" || len(s.Match) > 128 || s.Ended.IsZero() {
		return errors.New("invalid final match")
	}
	tx, err := a.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	result, err := tx.Exec(`INSERT INTO room_matches(match_id,ended,seconds,blue,red) VALUES(?,?,?,?,?)
 ON CONFLICT(match_id) DO UPDATE SET ended=excluded.ended,seconds=excluded.seconds,
 blue=excluded.blue,red=excluded.red WHERE room_matches.ended IS NULL`,
		s.Match, s.Ended.UnixMilli(), s.Seconds, s.Blue, s.Red)
	if err != nil {
		return err
	}
	if n, err := result.RowsAffected(); err != nil || n == 0 {
		return err // A second completion must not overwrite a settled result.
	}
	now := time.Now().Unix()
	for _, p := range s.Players {
		if p.Who == nil {
			continue
		}
		// Include signed-in participants with zero species. A logged-out
		// socket must not create records using a previous session.
		if _, err := tx.Exec(`INSERT INTO room_participants(uid,match_id,team)
 SELECT uid,?,? FROM sessions WHERE uid=? AND token=? AND expires>?
 ON CONFLICT(uid,match_id) DO NOTHING`, s.Match, p.Team, p.Who.ID, p.Who.digest, now); err != nil {
			return err
		}
	}
	return tx.Commit()
}

type historyEntry struct {
	Match   string `json:"match"`
	Ended   int64  `json:"ended"`
	Seconds int    `json:"seconds"`
	Blue    int    `json:"blue"`
	Red     int    `json:"red"`
	Team    int    `json:"team"`
	Kinds   int    `json:"kinds"`
	Birds   []int  `json:"birds"`
	Result  string `json:"result"`
}

type matchHistory struct {
	Enabled bool           `json:"enabled"`
	UID     int64          `json:"uid"`
	Total   int            `json:"total"`
	Rows    []historyEntry `json:"rows"`
}

func historyFor(tx *sql.Tx, uid int64) (matchHistory, error) {
	out := matchHistory{Enabled: true, UID: uid, Rows: []historyEntry{}}
	// Apply the limit to complete matches before joining their bird lists.
	rows, err := tx.Query(`WITH recent AS (
 SELECT p.uid,p.match_id,m.ended,m.seconds,m.blue,m.red,p.team,count(*) OVER () AS total
 FROM room_participants p JOIN room_matches m USING(match_id)
 WHERE p.uid=? AND m.ended IS NOT NULL
 ORDER BY m.ended DESC,p.match_id DESC LIMIT 10
 )
 SELECT r.match_id,r.ended,r.seconds,r.blue,r.red,r.team,r.total,b.bird
 FROM recent r LEFT JOIN room_match_birds b USING(uid,match_id)
 ORDER BY r.ended DESC,r.match_id DESC,b.bird`, uid)
	if err != nil {
		return out, err
	}
	defer rows.Close()
	for rows.Next() {
		var h historyEntry
		var bird sql.NullInt64
		if err := rows.Scan(&h.Match, &h.Ended, &h.Seconds, &h.Blue, &h.Red, &h.Team, &out.Total, &bird); err != nil {
			return out, err
		}
		if len(out.Rows) == 0 || out.Rows[len(out.Rows)-1].Match != h.Match {
			h.Birds = []int{}
			h.Result = "draw"
			if h.Blue != h.Red {
				if (h.Blue > h.Red) == (h.Team == 0) {
					h.Result = "win"
				} else {
					h.Result = "loss"
				}
			}
			out.Rows = append(out.Rows, h)
		}
		if bird.Valid {
			current := &out.Rows[len(out.Rows)-1]
			current.Birds = append(current.Birds, int(bird.Int64))
			current.Kinds++
		}
	}
	return out, rows.Err()
}
