package stiles

import (
	"strconv"
	"strings"
	"testing"

	"gno.land/p/nt/uassert/v0"
	"gno.land/p/stilesdev/stiles/rules"
	"gno.land/p/stilesdev/stiles/spec"
	h2 "gno.land/p/stilesdev/tavernpoints/v2/harness"
)

// Regression tests for the second audit's contract fixes.

// dropInv is a harness that stops checking one invariant.
type dropInv struct {
	spec.Harness
	drop string
}

func (d dropInv) Invariants() []spec.Invariant {
	var out []spec.Invariant
	for _, inv := range d.Harness.Invariants() {
		if inv.ID != d.drop {
			out = append(out, inv)
		}
	}
	return out
}

func h2WithoutInv4() spec.Harness { return dropInv{h2.New(), "INV-4"} }

// The attack that broke v1 travels with the whole line: v3, which succeeds a
// clean v2, must still keep v1's regression, and no successor may stop
// checking an invariant its line broke.
func TestLineageKeepsRegressions(cur realm, t *testing.T) {
	v1 := "gno.land/r/test/line/v1"
	v2 := "gno.land/r/test/line/v2"
	v3 := "gno.land/r/test/line/v3"
	lazy := "gno.land/r/test/line/lazy"
	registerV1(cur, v1)
	testing.SetRealm(testing.NewUserRealm(stranger))
	Run(cross(cur), v1, s5) // breaks INV-4 and INV-2
	registerV2(cur, v2, v1)
	testing.SetRealm(testing.NewUserRealm(admin))
	ConfirmSuccessor(cross(cur), v1, v2)
	uassert.Equal(t, ScenarioHash(s5), strings.Join(mustRealm(v2).required, ","))

	// A successor whose harness dropped INV-4 can't be linked.
	testing.SetRealm(testing.NewCodeRealm(lazy))
	Register(cross(cur), admin, tpEngineV2, tpHarnessV2, h2WithoutInv4, nopLedger, rulesV1, 20, v2)
	testing.SetRealm(testing.NewUserRealm(admin))
	uassert.AbortsWithMessage(t, cur, ErrMissingInvariant+": "+lazy+"'s harness does not check INV-4, which "+v2+"'s line broke",
		func() { ConfirmSuccessor(cross(cur), v2, lazy) })
	uassert.Equal(t, "", SuccessorOf(v2))

	// v2 broke nothing itself, but v3 inherits v1's regression through it.
	registerV2(cur, v3, v2)
	testing.SetRealm(testing.NewUserRealm(admin))
	ConfirmSuccessor(cross(cur), v2, v3)
	n := mustRealm(v3)
	uassert.True(t, inSuite(n, ScenarioHash(s5)), "v3 lost v1's regression")
	uassert.Equal(t, ScenarioHash(s5), strings.Join(n.required, ","))
	uassert.True(t, contains(n.brokenIDs, "INV-4") && contains(n.brokenIDs, "INV-2"), strings.Join(n.brokenIDs, ","))
	uassert.Equal(t, v2, PredecessorOf(v3))
}

// A realm can name any predecessor whose admin it also names; until that
// admin confirms, it's a claim, not a link.
func TestPredecessorNeedsConfirmation(cur realm, t *testing.T) {
	v1 := "gno.land/r/test/claim/v1"
	v2 := "gno.land/r/test/claim/v2"
	registerV1(cur, v1)
	registerV2(cur, v2, v1)
	uassert.Equal(t, "", PredecessorOf(v2))
	uassert.Equal(t, v1, ClaimedPredecessor(v2))
	uassert.True(t, strings.Contains(SummaryJSON(v2), `"prev":"","claimsPrev":"`+v1+`"`))
	uassert.True(t, strings.Contains(Render("realm/"+v2), "Claims to succeed `"+v1+"` (not confirmed"))
	testing.SetRealm(testing.NewUserRealm(admin))
	ConfirmSuccessor(cross(cur), v1, v2)
	uassert.Equal(t, v1, PredecessorOf(v2))
	uassert.True(t, strings.Contains(Render("realm/"+v2), "Predecessor: ["+v1+"]"))
}

// A rule version activates by height alone; the next record after it is a
// RULES_ACTIVATED record naming the block, so the history shows it.
func TestActivationIsRecorded(cur realm, t *testing.T) {
	path := "gno.land/r/test/activate"
	registerV1(cur, path)
	testing.SetRealm(testing.NewUserRealm(admin))
	ProposeRules(cross(cur), path, rulesV2)
	_, at := PendingRules(path)
	testing.SkipHeights(25)
	testing.SetRealm(testing.NewUserRealm(admin))
	AddToSuite(cross(cur), path, "alice checkin", "normal")
	n := RecordCount(path)
	all := RecordsText(path, 0, 100)
	act := strings.Index(all, "|"+KindRulesActivated+"|v2 active since block "+strconv.FormatInt(at, 10)+"|")
	add := strings.Index(all, "|"+KindSuiteAdd+"|")
	uassert.True(t, act > 0 && add > act, all) // activation recorded before the record that follows it
	// Only once.
	testing.SetRealm(testing.NewUserRealm(admin))
	AddToSuite(cross(cur), path, "bob checkin", "normal")
	uassert.Equal(t, n+1, RecordCount(path))
}

var auditLog2 []rules.ActionRecord

func auditLedger2(from, limit int) []rules.ActionRecord {
	if from >= len(auditLog2) {
		return nil
	}
	end := from + limit
	if end > len(auditLog2) {
		end = len(auditLog2)
	}
	return auditLog2[from:end]
}

// RecordLiveAudit saves the audit's progress, so the ledger is audited past
// MaxAuditRecords and AuditLive resumes where it stopped (FR-22).
func TestRecordLiveAudit(cur realm, t *testing.T) {
	path := "gno.land/r/test/h/audit2"
	testing.SetRealm(testing.NewCodeRealm(path))
	Register(cross(cur), admin, engineV1, harnessV1, nopFactory, auditLedger2, rulesV1, 20, "")
	auditLog2 = nil
	for i := 1; i <= MaxAuditRecords+1; i++ {
		a, _ := spec.ActorAddress(spec.Aliases()[i%5])
		auditLog2 = append(auditLog2, rules.ActionRecord{Seq: int64(i), Actor: a, Kind: "checkin",
			Height: int64(1000 + 100*i), RuleVersion: 1, Points: 10})
	}
	testing.SetRealm(testing.NewUserRealm(stranger))
	m := strconv.Itoa(MaxAuditRecords)
	m1 := strconv.Itoa(MaxAuditRecords + 1)
	uassert.Equal(t, "records 1-"+m+": 0 mismatches", RecordLiveAudit(cross(cur), path))
	uassert.Equal(t, KindLiveAudit, Latest(path).Kind)
	testing.SetRealm(testing.NewUserRealm(stranger))
	uassert.Equal(t, "records "+m1+"-"+m1+": 0 mismatches", RecordLiveAudit(cross(cur), path))
	testing.SetRealm(testing.NewUserRealm(stranger))
	uassert.AbortsWithMessage(t, cur, ErrNothingToAudit+": "+path+" has no records past "+m1,
		func() { RecordLiveAudit(cross(cur), path) })

	// New records: one over-scored, one that skips a sequence number.
	bob, _ := spec.ActorAddress("bob")
	k := MaxAuditRecords + 2 // the next record's index+1
	auditLog2 = append(auditLog2,
		rules.ActionRecord{Seq: int64(k), Actor: bob, Kind: "checkin", Height: 100000, RuleVersion: 1, Points: 99},
		rules.ActionRecord{Seq: int64(k + 2), Actor: bob, Kind: "checkin", Height: 100200, RuleVersion: 1, Points: 10})
	ks, k1, k2 := strconv.Itoa(k), strconv.Itoa(k+1), strconv.Itoa(k+2)
	out := AuditLive(path, 0, 0)
	uassert.True(t, strings.HasPrefix(out, "recorded at block "), out)
	uassert.True(t, strings.Contains(out, ": records 1-"+m1+", 0 mismatches\naudited records "+ks+"-"+k1+" of "+path+": 2 mismatches"), out)
	uassert.True(t, strings.Contains(out, "seq "+ks+" "+bob.String()+": want 10, got 99"), out)
	uassert.True(t, strings.Contains(out, "seq "+k2+" "+bob.String()+": is record "+k1+" of the ledger"), out)
	testing.SetRealm(testing.NewUserRealm(stranger))
	uassert.Equal(t, "records "+ks+"-"+k1+": 2 mismatches", RecordLiveAudit(cross(cur), path))
	uassert.True(t, strings.Contains(SummaryJSON(path), `"audit":{"records":`+k1+`,"mismatches":2,`))
	uassert.True(t, strings.Contains(Render("realm/"+path), "records 1-"+k1+": 2 mismatches"))
	auditLog2 = nil
}

// Consumers can require a minimum age and check what a realm promises.
func TestVerifiedSinceAndCoverage(cur realm, t *testing.T) {
	path := "gno.land/r/test/since"
	registerV2(cur, path, "")
	uassert.Equal(t, "INV-1,INV-2,INV-3,INV-4,"+InvRulesReproduce, strings.Join(Coverage(path), ","))
	uassert.Equal(t, int64(0), VerifiedSince(path))
	testing.SetRealm(testing.NewUserRealm(admin))
	AddToSuite(cross(cur), path, s1, "normal")
	RunSuite(cross(cur), path)
	uassert.Equal(t, StatusVerified, StatusOf(path))
	uassert.True(t, VerifiedSince(path) > 0)
	testing.SetRealm(testing.NewUserRealm(admin))
	AddToSuite(cross(cur), path, s2, "boundary")
	uassert.Equal(t, int64(0), VerifiedSince(path)) // UNTESTED again
}
