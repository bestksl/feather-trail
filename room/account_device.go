package main

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/sha256"
	"crypto/x509"
	"database/sql"
	"encoding/hex"
	"math/big"
	"net/http"
	"time"
)

type deviceRequest struct {
	Action    string `json:"action"`
	UID       int64  `json:"uid"`
	Key       []byte `json:"key"`
	Signature []byte `json:"signature"`
}

// The browser keeps a non-exportable Web Crypto key, not a copy of the
// session cookie. The public key alone never opens an account.
func resumeDevice(tx *sql.Tx, w http.ResponseWriter, old []byte, in deviceRequest, local bool) (any, error) {
	denied := accountError{401, "这台设备需要重新登录。"}
	if len(in.Key) != 91 || in.UID < 1 {
		return nil, denied
	}
	parsed, err := x509.ParsePKIXPublicKey(in.Key)
	key, ok := parsed.(*ecdsa.PublicKey)
	if err != nil || !ok || key.Curve != elliptic.P256() {
		return nil, denied
	}
	u, err := accountFor(tx, old)
	if err != nil {
		return nil, err
	}
	now := time.Now()
	if in.Action == "bind" {
		if u == nil || u.ID != in.UID {
			return nil, denied
		}
		_, err = tx.Exec(`INSERT INTO session_devices (token,public_key) VALUES(?,?)
    ON CONFLICT(token) DO UPDATE SET public_key=excluded.public_key,challenge=NULL,deadline=0`, old, in.Key)
		if err != nil {
			return nil, err
		}
		return map[string]bool{"enabled": true}, tx.Commit()
	}
	// Never replace another tab's live login, even with a valid proof.
	if u != nil {
		return nil, conflict("登录状态已变化，请重新连接。")
	}
	var token, challenge []byte
	var deadline int64
	err = tx.QueryRow(`SELECT s.token,d.challenge,d.deadline FROM session_devices d JOIN sessions s USING(token)
     WHERE d.public_key=? AND s.uid=? AND s.expires>?`, in.Key, in.UID, now.Unix()).Scan(&token, &challenge, &deadline)
	if err == sql.ErrNoRows {
		return nil, denied
	}
	if err != nil {
		return nil, err
	}
	switch in.Action {
	case "challenge":
		// Two tabs can request a challenge concurrently. Only the first correct
		// response consumes it, and the second tab can read the new cookie.
		if len(challenge) != 32 || deadline <= now.Unix() {
			challenge, err = randomBytes(32)
			if err != nil {
				return nil, err
			}
			if _, err = tx.Exec("UPDATE session_devices SET challenge=?,deadline=? WHERE token=?", challenge, now.Add(time.Minute).Unix(), token); err != nil {
				return nil, err
			}
		}
		return map[string]any{"enabled": true, "challenge": challenge}, tx.Commit()
	case "resume":
		if len(challenge) != 32 || deadline <= now.Unix() || len(in.Signature) != 64 {
			return nil, denied
		}
		h := sha256.Sum256(append([]byte("xunyu-device-v1:"), challenge...))
		if !ecdsa.Verify(key, h[:], new(big.Int).SetBytes(in.Signature[:32]), new(big.Int).SetBytes(in.Signature[32:])) {
			return nil, denied
		}
		raw, err := randomBytes(32)
		if err != nil {
			return nil, err
		}
		fresh := hex.EncodeToString(raw)
		if _, err = tx.Exec("UPDATE session_devices SET challenge=NULL,deadline=0 WHERE token=?", token); err != nil {
			return nil, err
		}
		res, err := tx.Exec("UPDATE sessions SET token=?,expires=? WHERE token=? AND uid=? AND expires>?", digest(fresh), now.Add(sessionDuration).Unix(), token, in.UID, now.Unix())
		if err != nil {
			return nil, err
		}
		if n, err := res.RowsAffected(); err != nil || n != 1 {
			return nil, denied
		}
		if err = tx.Commit(); err != nil {
			return nil, err
		}
		setAccountCookie(w, fresh, local)
		return map[string]bool{"enabled": true}, nil
	default:
		return nil, badInput("无效的设备请求。")
	}
}
