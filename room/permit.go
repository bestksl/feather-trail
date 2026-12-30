package main

import "database/sql"

// Solo WRC only. There is no location, plate number, real name or trip log.
const permitVersion = 1
const impoundMS int64 = 24 * 60 * 60 * 1000

type permitRequest struct {
	UID      int64  `json:"uid"`
	Version  int    `json:"version"`
	Action   string `json:"action"`
	Previous int64  `json:"previous"`
	Delayed  int64  `json:"delayed"`
}
type permitReceipt struct {
	Enabled bool  `json:"enabled"`
	UID     int64 `json:"uid"`
	Version int   `json:"version"`
	Now     int64 `json:"now"`
	Signed  int64 `json:"signed"`
	Stop    int64 `json:"stop"`
	Until   int64 `json:"until"`
}

// Auth and the exact session owner are checked by handleAccount. Changes to
// the bird journal and the leaderboard never grant or renew driving access.
func driverPermit(tx *sql.Tx, in permitRequest, now int64) (permitReceipt, error) {
	p := permitReceipt{Enabled: true, UID: in.UID, Version: permitVersion, Now: now}
	if in.Version != permitVersion || (in.Action != "check" && in.Action != "sign" && in.Action != "stop") {
		return p, badInput("请核对护林协议版本和操作。")
	}
	var v int
	err := tx.QueryRow("SELECT version,signed_ms,stop_ms FROM park_driver WHERE uid=?", in.UID).Scan(&v, &p.Signed, &p.Stop)
	if err != nil && err != sql.ErrNoRows {
		return p, err
	}
	if v > permitVersion {
		return p, conflict("请更新游戏后再使用车辆。")
	}
	if v != permitVersion {
		p.Signed = 0
	}
	switch in.Action {
	case "sign":
		if p.Signed == 0 {
			p.Signed = now
			_, err = tx.Exec(`INSERT INTO park_driver(uid,version,signed_ms) VALUES(?,?,?)
			ON CONFLICT(uid) DO UPDATE SET version=excluded.version, signed_ms=excluded.signed_ms`, in.UID, permitVersion, now)
			if err != nil {
				return p, err
			}
		}
	case "stop":
		if p.Signed == 0 {
			return p, conflict("请先签署护林协议。")
		}
		// The last observed slip is a compare-and-swap token. Retries (even
		// after release), two tabs and a new signature cannot extend a hold.
		if in.Previous == p.Stop && now >= p.Stop+impoundMS {
			at := now
			if in.Delayed != 0 {
				// A disconnected game can report a pending stop on reconnect.
				// The timestamp refers to the last synchronized server clock.
				if in.Delayed < p.Signed || in.Delayed > now || now-in.Delayed >= impoundMS ||
					(p.Stop != 0 && in.Delayed < p.Stop+impoundMS) {
					return p, badInput("扣车记录时间不符，请重新打开车库。")
				}
				at = in.Delayed
			}
			if _, err = tx.Exec("UPDATE park_driver SET stop_ms=? WHERE uid=?", at, in.UID); err != nil {
				return p, err
			}
			p.Stop = at
		}
	}
	if p.Stop != 0 {
		p.Until = p.Stop + impoundMS
	}
	return p, tx.Commit()
}
