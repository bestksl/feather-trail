//go:build cgo

package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"testing"
)

const (
	cloudFixtureOpenIDA = "wx_fixture_a"
	cloudFixtureOpenIDB = "wx_fixture_b"
)

type cloudFixture struct {
	a                *accounts
	path             string
	webA, webB       *testAccount
	uidA, uidB       int64
	openIDA, openIDB string
	legacyA, legacyB json.RawMessage
}

func newCloudFixture(t *testing.T) *cloudFixture {
	t.Helper()
	path := filepath.Join(t.TempDir(), "synthetic-cloud.sqlite")
	webA := accountFixture(t, path)
	webB := *webA
	a := webA.call("register", createPlayer, 200).User.ID
	b := webB.call("register", `{"login":"fictional_b","password":"synthetic-only","name":"模拟账号乙"}`, 200).User.ID
	webA.call("journal", fmt.Sprintf(`{"uid":%d,"generation":1,"birds":[{"bird":3,"score":72,"site":1},{"bird":7,"score":55,"site":2}]}`, a), 200)
	webB.call("journal", fmt.Sprintf(`{"uid":%d,"generation":1,"birds":[{"bird":3,"score":60,"site":4},{"bird":42,"score":88,"site":1}]}`, b), 200)
	return &cloudFixture{
		a: webA.a, path: path, webA: webA, webB: &webB, uidA: a, uidB: b,
		openIDA: cloudFixtureOpenIDA, openIDB: cloudFixtureOpenIDB,
		legacyA: loadCloudFixture(t, "legacy-storage-sample.json"),
		legacyB: loadCloudFixture(t, "legacy-storage-sample-b.json"),
	}
}

func loadCloudFixture(t *testing.T, name string) []byte {
	t.Helper()
	value, err := os.ReadFile(filepath.Join("testdata", "cloud", name))
	if err != nil {
		t.Fatal(err)
	}
	return value
}
