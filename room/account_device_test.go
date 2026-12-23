//go:build cgo

package main

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/x509"
	"encoding/json"
	"testing"
	"time"
)

func TestRememberedBrowser(t *testing.T) {
	c := accountFixture(t, ":memory:")
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	pub, err := x509.MarshalPKIXPublicKey(&key.PublicKey)
	if err != nil {
		t.Fatal(err)
	}
	request := func(action string, sig []byte, status int) apiResult {
		b, _ := json.Marshal(deviceRequest{Action: action, UID: 1, Key: pub, Signature: sig})
		return c.call("device", string(b), status)
	}
	request("bind", nil, 401)
	c.call("register", createPlayer, 200)
	if c.cookie.MaxAge != 365*86400 {
		t.Fatal("cookie lifetime")
	}
	if _, err = c.a.db.Exec("UPDATE sessions SET expires=?", time.Now().Add(26*24*time.Hour).Unix()); err != nil {
		t.Fatal(err)
	}
	c.call("me", "", 200)
	if c.cookie.Expires.Before(time.Now().Add(364 * 24 * time.Hour)) {
		t.Fatal("legacy session not upgraded")
	}
	request("bind", nil, 200)
	c.call("journal", `{"uid":1,"generation":1,"birds":[{"bird":22,"score":97,"site":2}]}`, 200)
	old := c.cookie
	request("challenge", nil, 409)
	c.cookie = nil
	prove := func() []byte {
		nonce := request("challenge", nil, 200).Challenge
		if len(nonce) != 32 {
			t.Fatal("missing nonce")
		}
		h := sha256.Sum256(append([]byte("xunyu-device-v1:"), nonce...))
		r, s, err := ecdsa.Sign(rand.Reader, key, h[:])
		if err != nil {
			t.Fatal(err)
		}
		return append(r.FillBytes(make([]byte, 32)), s.FillBytes(make([]byte, 32))...)
	}
	sig := prove()
	request("resume", make([]byte, 64), 401)
	if _, err = c.a.db.Exec("UPDATE session_devices SET deadline=0"); err != nil {
		t.Fatal(err)
	}
	request("resume", sig, 401)
	sig = prove()
	request("resume", sig, 200)
	current := c.cookie
	if current == nil || current.Value == old.Value {
		t.Fatal("no rotation")
	}
	if x := c.call("me", "", 200); x.User == nil || len(x.Birds) != 1 || x.Birds[0].Bird != 22 {
		t.Fatal("journal lost")
	}
	c.cookie = old
	if c.call("me", "", 200).User != nil {
		t.Fatal("old token worked")
	}
	request("resume", sig, 401)
	request("challenge", nil, 200)
	request("resume", sig, 401)
	c.cookie = current
	c.call("logout", `{"uid":1}`, 200)
	c.cookie = nil
	request("challenge", nil, 401)
	var n int
	if err := c.a.db.QueryRow("SELECT count(*) FROM session_devices").Scan(&n); err != nil || n != 0 {
		t.Fatal("binding survived logout", err)
	}
}
