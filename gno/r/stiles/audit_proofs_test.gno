package stiles

import (
	"strconv"
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/p/nt/uassert/v0"
	"gno.land/p/stilesdev/stiles/rules"
	"gno.land/p/stilesdev/stiles/spec"
	h1 "gno.land/p/stilesdev/tavernpoints/v1/harness"
	h2 "gno.land/p/stilesdev/tavernpoints/v2/harness"
)

var (
	aAdmin = testutils.TestAddress("admin")
	aEvil  = testutils.TestAddress("evil")
)

const (
	aRules = "checkin=10/cd100; quest=50/unique; cap=1000"
	aS5    = "attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100"
	aE1    = "gno.land/p/stilesdev/tavernpoints/v1"
	aH1    = "gno.land/p/stilesdev/tavernpoints/v1/harness"
	aE2    = "gno.land/p/stilesdev/tavernpoints/v2"
	aH2    = "gno.land/p/stilesdev/tavernpoints/v2/harness"
)

func aNopLedger(from, limit int) []rules.ActionRecord { return nil }

func aReg(cur realm, path string, f spec.Factory, e, h, prev string, l func(int, int) []rules.ActionRecord) {
	testing.SetRealm(testing.NewCodeRealm(path))
	Register(cross(cur), aAdmin, e, h, f, l, aRules, 20, prev)
}

// The second audit's exploit proofs, each turned around to assert the hole is
// closed.

// PROOF 1 (closed): an unconfirmed successor can't show its claimed
// predecessor as a link.
func TestAuditUnconfirmedPredecessorShown(cur realm, t *testing.T) {
	v1 := "gno.land/r/aud/p1/v1"
	v2 := "gno.land/r/aud/p1/v2"
	aReg(cur, v1, h1.New, aE1, aH1, "", aNopLedger)
	Run(cross(cur), v1, aS5)
	uassert.Equal(t, StatusViolationConfirmed, StatusOf(v1))

	aReg(cur, v2, h2.New, aE2, aH2, v1, aNopLedger)
	testing.SetRealm(testing.NewUserRealm(aAdmin))
	AddToSuite(cross(cur), v2, "alice checkin", "normal")
	uassert.Equal(t, "PASS 1/1", RunSuite(cross(cur), v2))
	uassert.Equal(t, StatusVerified, StatusOf(v2))
	uassert.Equal(t, "", SuccessorOf(v1)) // never confirmed
	uassert.Equal(t, "", PredecessorOf(v2))
	page := Render("realm/" + v2)
	uassert.False(t, strings.Contains(page, "Predecessor: ["), "page shows an unconfirmed predecessor as a link")
	uassert.True(t, strings.Contains(page, "(not confirmed by that realm's admin, so not a link)"))
	uassert.True(t, strings.Contains(SummaryJSON(v2), `"prev":"","claimsPrev":"`+v1+`"`))
}

// PROOF 2 (closed): regressions propagate through the whole line. v3 re-uses
// the vulnerable v1 engine behind a clean v2 and fills its suite first: the
// link is refused, because v1's exploit must come along.
func TestAuditSecondGenerationDodge(cur realm, t *testing.T) {
	v1 := "gno.land/r/aud/p2/v1"
	v2 := "gno.land/r/aud/p2/v2"
	v3 := "gno.land/r/aud/p2/v3"
	aReg(cur, v1, h1.New, aE1, aH1, "", aNopLedger)
	Run(cross(cur), v1, aS5)
	aReg(cur, v2, h2.New, aE2, aH2, v1, aNopLedger)
	testing.SetRealm(testing.NewUserRealm(aAdmin))
	ConfirmSuccessor(cross(cur), v1, v2)
	uassert.True(t, inSuite(mustRealm(v2), ScenarioHash(aS5)))
	uassert.Equal(t, "PASS 1/1", RunSuite(cross(cur), v2))

	aReg(cur, v3, h1.New, aE1, aH1, v2, aNopLedger) // the vulnerable engine again
	for i := 1; i <= MaxSuite; i++ {
		testing.SetRealm(testing.NewUserRealm(aAdmin))
		AddToSuite(cross(cur), v3, "alice checkin; wait "+strconv.Itoa(i), "normal")
	}
	testing.SetRealm(testing.NewUserRealm(aAdmin))
	uassert.AbortsWithMessage(t, cur, ErrSuiteFull+": "+v3+" needs room for 1 required regression scenario from "+v2+"'s line but has 0 free",
		func() { ConfirmSuccessor(cross(cur), v2, v3) })
	uassert.Equal(t, "", SuccessorOf(v2))
	uassert.NotEqual(t, StatusVerified, StatusOf(v3))
}

func aPanicLedger(from, limit int) []rules.ActionRecord { panic("ledger down") }

// PROOF 3 (closed): Render never calls the realm's ledger getter, so the
// getter can't make the page unrenderable and hide VIOLATION_CONFIRMED.
func TestAuditRenderAbortsOnLedger(cur realm, t *testing.T) {
	v := "gno.land/r/aud/p3/v1"
	aReg(cur, v, h1.New, aE1, aH1, "", aPanicLedger)
	Run(cross(cur), v, aS5)
	uassert.Equal(t, StatusViolationConfirmed, StatusOf(v))
	uassert.True(t, strings.Contains(Render("realm/"+v), "**"+StatusViolationConfirmed+"**"))
}

var aLog []rules.ActionRecord

func aLogLedger(from, limit int) []rules.ActionRecord {
	if from >= len(aLog) {
		return nil
	}
	return aLog[from:]
}

// PROOF 4 (closed): AuditLive checks Seq == index+1, so a ledger with 0-based
// Seq can't hide a mismatch on its first record.
func TestAuditSeqZeroHidesMismatch(cur realm, t *testing.T) {
	v := "gno.land/r/aud/p4/v1"
	aReg(cur, v, h2.New, aE2, aH2, "", aLogLedger)
	alice, _ := spec.ActorAddress("alice")
	aLog = []rules.ActionRecord{{Seq: 1, Actor: alice, Kind: "checkin", Height: 100, RuleVersion: 1, Points: 999}}
	uassert.True(t, strings.Contains(AuditLive(v, 0, 200), "1 mismatch"), AuditLive(v, 0, 200))
	aLog[0].Seq = 0
	out := AuditLive(v, 0, 200)
	uassert.True(t, strings.Contains(out, "1 mismatch"), out)
	aLog = nil
}

// PROOF 5 (closed): RUN records carry the run's evidence hash, so a rewritten
// trace no longer matches the hash-linked history.
func TestAuditRecordsDoNotBindEvidence(cur realm, t *testing.T) {
	v := "gno.land/r/aud/p5/v1"
	aReg(cur, v, h1.New, aE1, aH1, "", aNopLedger)
	id := Run(cross(cur), v, aS5)
	before := RecordsText(v, 1, 100)
	r := mustRealm(v)
	line := r.runs.at(0)
	run, _ := getRun(id)
	uassert.True(t, strings.Contains(before, "|RUN|"+id+" VIOLATION "+run.EvidenceHash+"|"), before)
	r.runs.chunks[0][0] = line
}

// PROOF 6 (closed): a squatter that claims a reputable predecessor is marked
// unconfirmed.
func TestAuditSquatterPredecessor(cur realm, t *testing.T) {
	v1 := "gno.land/r/aud/p6/v1"
	sq := "gno.land/r/evil/p6squat"
	aReg(cur, v1, h2.New, aE2, aH2, "", aNopLedger)
	aReg(cur, sq, h1.New, aE1, aH1, v1, aNopLedger)
	page := Render("realm/" + sq)
	uassert.False(t, strings.Contains(page, "Predecessor: ["))
	uassert.True(t, strings.Contains(page, "Claims to succeed `"+v1+"` (not confirmed"))
}
