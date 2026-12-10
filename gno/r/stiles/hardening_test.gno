package stiles

import (
	"strconv"
	"strings"
	"testing"

	"gno.land/p/nt/uassert/v0"
	"gno.land/p/nt/urequire/v0"
	"gno.land/p/stilesdev/stiles/rules"
	"gno.land/p/stilesdev/stiles/spec"
	"gno.land/p/stilesdev/stiles/testharness"
)

// Regression tests for the audit fixes: each one pins a hole that was open.

// A harness can't publish an invariant that breaks pages, records or the
// RULES-REPRODUCE slot.
func TestMalformedInvariantsRefused(cur realm, t *testing.T) {
	cases := []struct {
		path string
		f    spec.Factory
		want string
	}{
		{"gno.land/r/test/h/badid", testharness.BadID, ErrHarness + ": invariant IDs must be unique, 1-16 of A-Z, 0-9 or '-'"},
		{"gno.land/r/test/h/reserved", testharness.Reserved, ErrHarness + ": invariant IDs must be unique, 1-16 of A-Z, 0-9 or '-'"},
		{"gno.land/r/test/h/sev", testharness.BadSeverity, ErrHarness + ": invariant INV-S has an undefined severity"},
		{"gno.land/r/test/h/nil", testharness.NilCheck, ErrHarness + ": invariant INV-N has no Check"},
		{"gno.land/r/test/h/desc", testharness.BadDesc, ErrHarness + ": invariant INV-D needs a one-line description of 1-160 characters without | or `"},
	}
	for _, c := range cases {
		registerTest(cur, c.path, c.f)
		uassert.AbortsWithMessage(t, cur, c.want, func() { Run(cross(cur), c.path, "alice add") }, c.path)
		uassert.Equal(t, 0, len(RecentRuns(c.path, 50)), c.path)
		// The promises read reports the problem instead of aborting.
		uassert.True(t, strings.Contains(PromisesJSON(c.path), `"error":"`+strings.TrimPrefix(c.want, ErrHarness+": ")), c.path)
	}
}

// A successor must have room for every finding scenario of its predecessor;
// it can't be linked while dropping one.
func TestInheritanceNeedsRoom(cur realm, t *testing.T) {
	v1 := "gno.land/r/test/h/room/v1"
	v2 := "gno.land/r/test/h/room/v2"
	registerV1(cur, v1)
	Run(cross(cur), v1, s5) // INV-4 and INV-2 on one scenario: one finding scenario
	register(cur, v2, v1)
	for i := 1; i <= MaxSuite; i++ {
		testing.SetRealm(testing.NewUserRealm(admin))
		AddToSuite(cross(cur), v2, "alice checkin; wait "+strconv.Itoa(i), "normal")
	}
	testing.SetRealm(testing.NewUserRealm(admin))
	uassert.AbortsWithMessage(t, cur, ErrSuiteFull+": "+v2+" needs room for 1 finding scenario from "+v1+" but has 0 free",
		func() { ConfirmSuccessor(cross(cur), v1, v2) })
	uassert.Equal(t, "", SuccessorOf(v1))
	uassert.Equal(t, StatusViolationConfirmed, StatusOf(v1))
}

var auditLog []rules.ActionRecord

func auditLedger(from, limit int) []rules.ActionRecord {
	if from >= len(auditLog) {
		return nil
	}
	end := from + limit
	if end > len(auditLog) {
		end = len(auditLog)
	}
	return auditLog[from:end]
}

// AuditLive checks each record's rule version against the version active at
// its height, checks heights never go back, and says what it did not audit.
func TestAuditLiveChecksVersionsAndCoverage(cur realm, t *testing.T) {
	path := "gno.land/r/test/h/audit"
	testing.SetRealm(testing.NewCodeRealm(path))
	Register(cross(cur), admin, engineV1, harnessV1, nopFactory, auditLedger, rulesV1, 20, "")
	alice, _ := spec.ActorAddress("alice")
	bob, _ := spec.ActorAddress("bob")
	auditLog = []rules.ActionRecord{
		{Seq: 1, Actor: alice, Kind: "checkin", Height: 1000, RuleVersion: 1, Points: 10},
		{Seq: 2, Actor: bob, Kind: "checkin", Height: 1001, RuleVersion: 2, Points: 10}, // v2 never existed
		{Seq: 3, Actor: bob, Kind: "quest", Nonce: "q1", Height: 900, RuleVersion: 1, Points: 50},
	}
	out := AuditLive(path, 0, 200)
	uassert.True(t, strings.HasPrefix(out, "audited records 1-3 of "+path+": 2 mismatches"), out)
	uassert.True(t, strings.Contains(out, "seq 2 "+bob.String()+": claims rules v2, but v1 was active at block 1001"), out)
	uassert.True(t, strings.Contains(out, "seq 3 "+bob.String()+": height 900 is before the previous record's 1001"), out)
	uassert.False(t, strings.Contains(out, "not audited"), out)

	auditLog = nil
	for i := 1; i <= MaxAuditRecords+1; i++ {
		a, _ := spec.ActorAddress([]string{"alice", "bob", "carol", "dave", "attacker"}[i%5])
		auditLog = append(auditLog, rules.ActionRecord{Seq: int64(i), Actor: a, Kind: "quest",
			Nonce: "n" + strconv.Itoa(i), Height: int64(1000 + i), RuleVersion: 1, Points: 50})
	}
	out = AuditLive(path, 0, 200)
	uassert.True(t, strings.Contains(out, "\nnot audited: records after 200"), out)
	auditLog = nil
}

// Run and finding IDs have exactly one spelling.
func TestStrictIDs(cur realm, t *testing.T) {
	path := "gno.land/r/test/h/ids"
	registerV1(cur, path)
	id := Run(cross(cur), path, s5)
	_, ok := getRun(id)
	uassert.True(t, ok, id)
	n := strings.TrimPrefix(id, "run-")
	for _, bad := range []string{"run-0" + n, "run-+" + n, "run-" + n + "x", "run-", "run--1", "run- " + n, "fnd-" + n} {
		_, ok := getRun(bad)
		uassert.False(t, ok, bad)
	}
	uassert.Equal(t, "null", RunJSON("run-0"+n))
	fid := FindingIDs(path)[0]
	uassert.True(t, strings.Contains(FindingJSON(fid), `"realm":"`+path+`"`), fid)
	uassert.Equal(t, "null", FindingJSON("fnd-0"+strings.TrimPrefix(fid, "fnd-")))
}

// Page paths and table cells can't inject markdown.
func TestRenderEscaping(t *testing.T) {
	uassert.True(t, strings.HasPrefix(Render("realm/<script>x"), "# Not a realm path"))
	uassert.True(t, strings.Contains(Render("realm/<script>x"), "`?script?x`"))
	uassert.True(t, strings.HasPrefix(Render("verify/a b"), "# Not a realm path"))
	uassert.True(t, strings.Contains(Render("[x](javascript:1)"), "`?x??javascript:1?`"))
	uassert.Equal(t, `a\|b \*c\* \[d\]\(e\) \<f\> x`, cell("a|b *c* [d](e) <f>\nx"))
	uassert.True(t, shellSafe("alice claim 5; wait 1"))
	uassert.False(t, shellSafe("a'b"))
	uassert.False(t, shellSafe("a\"b"))
}

func TestPagedReads(cur realm, t *testing.T) {
	path := "gno.land/r/test/h/paged"
	registerV1(cur, path)
	addDemoSuite(cur, path)
	all := RecordsJSON(path, 1, 100)
	uassert.True(t, strings.HasPrefix(all, `{"total":7,"records":[{"seq":1,`), all)
	two := RecordsJSON(path, 3, 2)
	uassert.True(t, strings.HasPrefix(two, `{"total":7,"records":[{"seq":3,`), two)
	uassert.Equal(t, 2, strings.Count(two, `"seq":`))
	p := PromisesJSON(path)
	for _, id := range []string{"INV-1", "INV-2", "INV-3", "INV-4", InvRulesReproduce} {
		uassert.True(t, strings.Contains(p, `"id":"`+id+`"`), id)
	}
	uassert.True(t, strings.HasSuffix(p, `"error":""}`), p)
	uassert.True(t, strings.Contains(RealmsJSON(), `"path":"`+path+`","status":"UNTESTED"`))
}

// lines keeps every entry in order across chunk boundaries.
func TestLinesChunks(t *testing.T) {
	var l lines
	for i := 0; i < 3*chunkSize+5; i++ {
		urequire.Equal(t, i, l.add(strconv.Itoa(i)))
	}
	uassert.Equal(t, 3*chunkSize+5, l.size())
	uassert.Equal(t, 4, len(l.chunks))
	for i := 0; i < l.size(); i++ {
		uassert.Equal(t, strconv.Itoa(i), l.at(i))
	}
}
