//go:build cgo

package main

import (
	"encoding/json"
	"fmt"
	"net/http/httptest"
	"path/filepath"
	"testing"
)

func TestDrivingPermitAccountBound(t *testing.T) {
	path := filepath.Join(t.TempDir(), "ranger.db")
	c := accountFixture(t, path)
	const check = `{"uid":1,"version":1,"action":"check"}`
	const sign = `{"uid":1,"version":1,"action":"sign"}`
	const stop = `{"uid":1,"version":1,"action":"stop","previous":0}`
	c.call("driving", sign, 401)
	a := c.call("register", createPlayer, 200)
	if a.User.RoadPermit != 1 {
		t.Fatal("no permit feature flag")
	}
	c.call("driving", `{"uid":2,"version":1,"action":"sign"}`, 409)
	c.call("driving", `{"uid":1,"version":2,"action":"sign"}`, 400)
	c.call("driving", `{"uid":1,"version":1,"action":"release"}`, 400)
	c.call("driving", `{"uid":1,"version":1,"action":"sign","until":0}`, 400)
	c.call("driving", stop, 409)
	read := func(c *testAccount, msg string) permitReceipt {
		w := httptest.NewRecorder()
		c.handler.ServeHTTP(w, c.req("driving", msg))
		var r permitReceipt
		if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &r) != nil || !r.Enabled || r.UID != 1 || r.Version != 1 {
			t.Fatalf("permit response %d %s", w.Code, w.Body.String())
		}
		return r
	}
	if r := read(c, check); r.Signed != 0 || r.Stop != 0 || r.Until != 0 {
		t.Fatal(r)
	}
	s := read(c, sign)
	if s.Signed == 0 || read(c, sign).Signed != s.Signed {
		t.Fatal("cannot renew by signing")
	}
	c.call("driving", `{"uid":1,"version":1,"action":"stop","delayed":1}`, 400)
	d := &testAccount{t: t, a: c.a, handler: c.handler}
	d.call("login", `{"login":"birder","password":"testing!one"}`, 200)
	if read(d, check).Signed != s.Signed {
		t.Fatal("new session lost signature")
	}
	r := read(c, stop)
	if r.Stop < s.Signed || r.Until-r.Stop != 86400000 {
		t.Fatal(r)
	}
	c.call("reset", `{"uid":1,"generation":1}`, 200)
	for _, msg := range []string{check, stop, sign, fmt.Sprintf(`{"uid":1,"version":1,"action":"stop","previous":%d}`, r.Stop)} {
		if m := read(d, msg); m.Signed != s.Signed || m.Until != r.Until {
			t.Fatal("hold changed", m)
		}
	}
	other := &testAccount{t: t, a: c.a, handler: c.handler}
	other.call("register", `{"login":"grove","password":"different!one","name":"松林"}`, 200)
	other.call("driving", stop, 409)
	other.call("driving", `{"uid":2,"version":1,"action":"stop"}`, 409)
	// Database reopen preserves the same release instant.
	f := accountFixture(t, path)
	f.cookie = d.cookie
	if read(f, check).Until != r.Until {
		t.Fatal("lost across restart")
	}
	advance := func(now, previous, delayed int64) permitReceipt {
		tx, err := c.a.db.Begin()
		if err != nil {
			t.Fatal(err)
		}
		defer tx.Rollback()
		m, err := driverPermit(tx, permitRequest{UID: 1, Version: 1, Action: "stop", Previous: previous, Delayed: delayed}, now)
		if err != nil {
			t.Fatal(err)
		}
		return m
	}
	if advance(r.Until-1, r.Stop, 0).Until != r.Until || advance(r.Until+1, 0, 0).Until != r.Until {
		t.Fatal("early release or replay")
	}
	next := advance(r.Until, r.Stop, 0)
	if next.Stop != r.Until || next.Until != r.Until+impoundMS {
		t.Fatal("exact boundary", next)
	}
	queued := advance(next.Until+3600000, next.Stop, next.Until+15000)
	if queued.Until != next.Until+15000+impoundMS {
		t.Fatal("network delay changed hold", queued)
	}
}
