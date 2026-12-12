package stiles

import (
	"chain"
	"chain/banker"
	"strconv"
	"strings"
	"testing"

	"gno.land/p/nt/uassert/v0"
	"gno.land/p/nt/urequire/v0"
	"gno.land/p/stilesdev/stiles/spec"
	"gno.land/p/stilesdev/stiles/testharness"
	h1 "gno.land/p/stilesdev/tavernpoints/v1/harness"
	h2 "gno.land/p/stilesdev/tavernpoints/v2/harness"
)

const (
	tpEngineV1  = "gno.land/p/stilesdev/tavernpoints/v1"
	tpHarnessV1 = "gno.land/p/stilesdev/tavernpoints/v1/harness"
	tpEngineV2  = "gno.land/p/stilesdev/tavernpoints/v2"
	tpHarnessV2 = "gno.land/p/stilesdev/tavernpoints/v2/harness"
	testEngine  = "gno.land/p/stilesdev/stiles/testharness"

	s1 = "alice checkin; wait 100; alice checkin; alice quest q1; alice claim 30"
	s2 = "alice checkin; alice checkin"
	s3 = "bob claim 10"
	s4 = "alice quest q1; alice claim 51; alice claim abc"
)

var demoSuite = []struct{ text, class string }{
	{s1, "normal"}, {s2, "boundary"}, {s3, "unauthorised"},
	{s4, "boundary+malformed"}, {s5, "double-claim"}, {s6, "replay"},
}

func registerV1(cur realm, path string) {
	testing.SetRealm(testing.NewCodeRealm(path))
	Register(cross(cur), admin, tpEngineV1, tpHarnessV1, h1.New, nopLedger, rulesV1, 20, "")
}

func registerV2(cur realm, path, prev string) {
	testing.SetRealm(testing.NewCodeRealm(path))
	Register(cross(cur), admin, tpEngineV2, tpHarnessV2, h2.New, nopLedger, rulesV1, 20, prev)
}

func registerTest(cur realm, path string, f spec.Factory) {
	testing.SetRealm(testing.NewCodeRealm(path))
	Register(cross(cur), admin, testEngine, testEngine, f, nopLedger, rulesV1, 20, "")
}

func addDemoSuite(cur realm, path string) {
	for _, s := range demoSuite {
		testing.SetRealm(testing.NewUserRealm(admin))
		AddToSuite(cross(cur), path, s.text, s.class)
	}
}

// sandbox re-executes a scenario in memory (execution is deterministic), to
// assert on individual steps; stored runs keep only the trace text.
func sandbox(t *testing.T, path, text string) *sandboxRun {
	r := mustRealm(path)
	steps, err := spec.Parse(text)
	urequire.NoError(t, err)
	return execute(r, r.Versions[activeVersion(r)-1], steps)
}

func mustGetRun(t *testing.T, id string) *RunRecord {
	run, ok := getRun(id)
	urequire.True(t, ok, id)
	return run
}

// T-ST-5: S5 double claim on v1 confirms INV-4 then INV-2, with a finding each.
func TestS5DoubleClaimOnV1(cur realm, t *testing.T) {
	path := "gno.land/r/test/p2/s5"
	registerV1(cur, path)
	run := mustGetRun(t, Run(cross(cur), path, s5))
	uassert.Equal(t, VerdictViolation, run.Verdict)
	uassert.Equal(t, 2, run.FirstFailStep) // zero-based: step 3
	uassert.Equal(t, "INV-4", run.Invariant)
	uassert.Equal(t, spec.High.String(), run.Severity.String()) // the first failure's, INV-4 (spec 7.6)
	uassert.Equal(t, "INV-4,INV-2", run.Failed)
	sr := sandbox(t, path, s5)
	urequire.Equal(t, 4, len(sr.Steps))
	uassert.Equal(t, "", sr.Steps[2].Err) // the full claim was accepted
	uassert.Equal(t, "INV-4", strings.Join(sr.Steps[2].Failed, ","))
	uassert.Equal(t, "INV-2,INV-4", strings.Join(sr.Steps[3].Failed, ","))
	uassert.True(t, strings.Contains(sr.Steps[3].Detail, "credits 200 > points 100"), sr.Steps[3].Detail)
	uassert.True(t, strings.Contains(run.Trace, "credits 200 > points 100"), run.Trace)

	ids := FindingIDs(path)
	urequire.Equal(t, 2, len(ids))
	uassert.True(t, strings.Contains(FindingText(ids[0]), " INV-4 High "), FindingText(ids[0]))
	uassert.True(t, strings.Contains(FindingText(ids[1]), " INV-2 Critical "), FindingText(ids[1]))
	uassert.Equal(t, StatusViolationConfirmed, StatusOf(path))
	uassert.Equal(t, KindFinding, Latest(path).Kind)
	uassert.Equal(t, 64, len(run.EvidenceHash))
}

// T-ST-6: S6 quest replay on v1 breaks RULES-REPRODUCE at step 2.
func TestS6ReplayOnV1(cur realm, t *testing.T) {
	path := "gno.land/r/test/p2/s6"
	registerV1(cur, path)
	run := mustGetRun(t, Run(cross(cur), path, s6))
	uassert.Equal(t, VerdictViolation, run.Verdict)
	uassert.Equal(t, 1, run.FirstFailStep)
	uassert.Equal(t, InvRulesReproduce, run.Invariant)
	uassert.Equal(t, spec.High.String(), run.Severity.String())
	uassert.True(t, strings.Contains(run.Trace, "want 0, got 50 (duplicate nonce)"), run.Trace)
	uassert.Equal(t, 1, len(FindingIDs(path)))
}

// T-ST-7, T-ST-18 core and the Run-driven transitions of T-ST-11:
// the suite fails exactly twice on v1 and passes 6/6 on the fixed v2.
func TestSuiteV1ThenFixedV2(cur realm, t *testing.T) {
	v1 := "gno.land/r/test/p2/tp/v1"
	v2 := "gno.land/r/test/p2/tp/v2"
	registerV1(cur, v1)
	addDemoSuite(cur, v1)
	uassert.Equal(t, StatusUntested, StatusOf(v1))

	uassert.Equal(t, "FAIL 2/6", RunSuite(cross(cur), v1))
	uassert.Equal(t, StatusViolationConfirmed, StatusOf(v1))
	uassert.Equal(t, KindSuiteFail, Latest(v1).Kind)
	uassert.Equal(t, 3, len(FindingIDs(v1))) // INV-4, INV-2, RULES-REPRODUCE
	violations := 0
	for _, id := range RecentRuns(v1, 50) {
		if mustGetRun(t, id).Verdict == VerdictViolation {
			violations++
		}
	}
	uassert.Equal(t, 2, violations)

	registerV2(cur, v2, v1)
	testing.SetRealm(testing.NewUserRealm(admin))
	ConfirmSuccessor(cross(cur), v1, v2)
	uassert.Equal(t, StatusSuperseded, StatusOf(v1))
	uassert.Equal(t, 6, len(strings.Split(SuiteText(v2), "\n")))
	uassert.Equal(t, StatusUntested, StatusOf(v2))

	uassert.Equal(t, "PASS 6/6", RunSuite(cross(cur), v2))
	uassert.Equal(t, StatusVerified, StatusOf(v2))
	uassert.True(t, IsVerified(v2))
	for _, id := range RecentRuns(v2, 50) {
		uassert.Equal(t, VerdictPass, mustGetRun(t, id).Verdict, RunTrace(id))
	}

	// A repeat RunSuite reuses every cached run and only adds a record.
	runsBefore := len(RecentRuns(v2, 50))
	uassert.Equal(t, "PASS 6/6", RunSuite(cross(cur), v2))
	uassert.Equal(t, runsBefore, len(RecentRuns(v2, 50)))
	uassert.Equal(t, KindSuitePass, Latest(v2).Kind)

	// Rules v2 activate: OUTDATED with no transaction, VERIFIED again after a re-run.
	testing.SetRealm(testing.NewUserRealm(admin))
	ProposeRules(cross(cur), v2, rulesV2)
	uassert.Equal(t, StatusVerified, StatusOf(v2))
	testing.SkipHeights(20)
	uassert.Equal(t, StatusOutdated, StatusOf(v2))
	uassert.Equal(t, "PASS 6/6", RunSuite(cross(cur), v2))
	uassert.Equal(t, StatusVerified, StatusOf(v2))
	uassert.Equal(t, runsBefore+6, len(RecentRuns(v2, 50)))
}

// T-ST-11: anyone's challenge Run turns VERIFIED into VIOLATION_CONFIRMED.
func TestChallengeRunOverturnsVerified(cur realm, t *testing.T) {
	path := "gno.land/r/test/p2/weak"
	registerV1(cur, path)
	testing.SetRealm(testing.NewUserRealm(admin))
	AddToSuite(cross(cur), path, s1, "normal") // a trivial, happy-path suite
	uassert.Equal(t, "PASS 1/1", RunSuite(cross(cur), path))
	uassert.Equal(t, StatusVerified, StatusOf(path))

	testing.SetRealm(testing.NewUserRealm(stranger))
	id := Run(cross(cur), path, s5)
	uassert.Equal(t, stranger, mustGetRun(t, id).Runner)
	uassert.Equal(t, StatusViolationConfirmed, StatusOf(path))
	uassert.False(t, IsVerified(path))
	// A suite pass can't clear it: the engine is immutable.
	uassert.Equal(t, "BLOCKED 1/1: 2 High or Critical findings", RunSuite(cross(cur), path))
	uassert.Equal(t, StatusViolationConfirmed, StatusOf(path))
}

// T-ST-8: the same scenario under the same rules runs once; findings never duplicate.
func TestRunDedupe(cur realm, t *testing.T) {
	path := "gno.land/r/test/p2/dedupe"
	registerV1(cur, path)
	first := Run(cross(cur), path, s5)
	uassert.AbortsWithMessage(t, cur, ErrDupRun+": "+first, func() { Run(cross(cur), path, s5) })
	// A whitespace variant is the same scenario.
	uassert.AbortsWithMessage(t, cur, ErrDupRun+": "+first, func() {
		Run(cross(cur), path, "attacker quest q1;attacker quest q2;  attacker claim 100; attacker claim 100")
	})
	uassert.Equal(t, 2, len(FindingIDs(path)))

	// Under new rules the scenario runs again, but the findings don't repeat.
	testing.SetRealm(testing.NewUserRealm(admin))
	ProposeRules(cross(cur), path, rulesV2)
	testing.SkipHeights(20)
	second := Run(cross(cur), path, s5)
	uassert.NotEqual(t, first, second)
	uassert.Equal(t, 2, mustGetRun(t, second).RuleVersion)
	uassert.Equal(t, 2, len(FindingIDs(path)))
}

// T-ST-14: Simulate equals the stored trace, and writes nothing.
func TestSimulateMatchesRun(cur realm, t *testing.T) {
	path := "gno.land/r/test/p2/sim"
	registerV1(cur, path)
	recs := RecordCount(path)
	sim := Simulate(path, s5)
	uassert.Equal(t, recs, RecordCount(path))
	uassert.Equal(t, 0, len(RecentRuns(path, 50)))
	uassert.Equal(t, 0, len(FindingIDs(path)))
	uassert.True(t, strings.Contains(sim, "step 3 h=3 attacker claim 100 -> ok | FAIL INV-4"), sim)
	uassert.True(t, strings.HasSuffix(sim, "verdict VIOLATION at step 3; failed INV-4,INV-2; severity High"), sim)

	id := Run(cross(cur), path, s5)
	uassert.Equal(t, sim, RunTrace(id))
	uassert.True(t, strings.HasPrefix(RunSummary(id), id+" "+path+" VIOLATION 3 INV-4 High 1 0 "), RunSummary(id))
	uassert.Equal(t, evidenceHash(sim, 0), mustGetRun(t, id).EvidenceHash)

	uassert.PanicsContains(t, cur, ErrScenarioParse, func() { Simulate(path, "mallory claim 1") })
}

// T-ST-15: a panic inside the harness is a rejected step; the run goes on.
// Also: harness code can't rewrite the trace, and long errors are cut.
func TestHarnessPanicsAreContained(cur realm, t *testing.T) {
	path := "gno.land/r/test/p2/boom"
	registerTest(cur, path, testharness.Counter)
	text := "alice add x; alice boom; alice add; alice loud"
	run := mustGetRun(t, Run(cross(cur), path, text))
	uassert.Equal(t, VerdictPass, run.Verdict)
	uassert.True(t, strings.Contains(run.Trace, "step 1 h=1 alice add x -> ok"), run.Trace) // the harness mutated its copy only
	uassert.True(t, strings.Contains(run.Trace, "step 2 h=2 alice boom -> rejected: PANIC: boom"), run.Trace)
	sr := sandbox(t, path, text)
	uassert.Equal(t, "", sr.Steps[2].Err)
	uassert.Equal(t, maxErrLen+3, len(sr.Steps[3].Err))

	// A failing Medium invariant is a finding, but only a flag on the status.
	bad := mustGetRun(t, Run(cross(cur), path, "alice add; alice bad"))
	uassert.Equal(t, "INV-T", bad.Invariant)
	uassert.Equal(t, spec.Medium.String(), bad.Severity.String())
	uassert.Equal(t, FlagLowFindings, strings.Join(Flags(path), ","))
	uassert.Equal(t, StatusRegistered, StatusOf(path))
}

// A panicking invariant counts as a failed invariant, not an aborted run.
func TestPanickyInvariant(cur realm, t *testing.T) {
	path := "gno.land/r/test/p2/panicinv"
	registerTest(cur, path, testharness.PanickyInvariant)
	run := mustGetRun(t, Run(cross(cur), path, "alice add; alice add"))
	uassert.Equal(t, 1, run.FirstFailStep)
	uassert.True(t, strings.Contains(run.Trace, "PANIC: invariant blew up"), run.Trace)
}

// A broken harness aborts the run with ERR_HARNESS and records nothing.
func TestBrokenHarnesses(cur realm, t *testing.T) {
	cases := []struct {
		path string
		f    spec.Factory
		want string
	}{
		{"gno.land/r/test/p2/nil", testharness.Nil, ErrHarness + ": factory returned nil"},
		{"gno.land/r/test/p2/panicf", testharness.PanicFactory, ErrHarness + ": factory: PANIC: factory blew up"},
		{"gno.land/r/test/p2/many", testharness.TooManyInvariants, ErrHarness + ": more than " + strconv.Itoa(spec.MaxInvariants) + " invariants"},
		{"gno.land/r/test/p2/dup", testharness.DuplicateIDs, ErrHarness + ": invariant IDs must be unique, 1-16 of A-Z, 0-9 or '-'"},
	}
	for _, c := range cases {
		registerTest(cur, c.path, c.f)
		uassert.AbortsWithMessage(t, cur, c.want, func() { Run(cross(cur), c.path, "alice add") }, c.path)
		uassert.Equal(t, 0, len(RecentRuns(c.path, 50)))
		uassert.Equal(t, 1, RecordCount(c.path))
	}
}

func TestRunGuards(cur realm, t *testing.T) {
	uassert.AbortsWithMessage(t, cur, ErrUnknownRealm+": gno.land/r/nobody/x", func() { Run(cross(cur), "gno.land/r/nobody/x", s5) })
	path := "gno.land/r/test/p2/guards"
	registerV1(cur, path)
	uassert.AbortsContains(t, cur, ErrScenarioParse+": scenario: step 1", func() { Run(cross(cur), path, "") })
	uassert.AbortsWithMessage(t, cur, ErrEmptySuite, func() { RunSuite(cross(cur), path) })
	uassert.PanicsWithMessage(t, cur, ErrUnknownRun+": run-0", func() { RunTrace("run-0") })
}

// T-ST-10: Stiles never holds coins.
func TestStilesHoldsNoCoins(t *testing.T) {
	b := banker.NewReadonlyBanker()
	uassert.Equal(t, 0, len(b.GetCoins(chain.PackageAddress("gno.land/r/stilesdev/stiles"))))
}

func TestRenderEdges(t *testing.T) {
	uassert.True(t, strings.HasPrefix(Render("nope"), "# Not found"))
	uassert.True(t, strings.Contains(Render("realm/gno.land/r/nobody/x"), "**UNREGISTERED**"))
	uassert.True(t, strings.Contains(Render("verify/gno.land/r/nobody/x"), "status: UNREGISTERED"))
	uassert.True(t, strings.Contains(Render("verify/gno.land/r/nobody/x"), "verified: false"))
	uassert.True(t, strings.HasPrefix(Render("run/run-999999"), "# Run not found"))
	uassert.True(t, strings.HasPrefix(Render("finding/fnd-0"), "# Finding not found"))
	uassert.Equal(t, "8bad5f…3a2b done", shortHashes("8bad5fbe9161ae19bc98a907a2b2ddfcf55b07a22882180ca035b746eba63a2b done"))
	row := traceRow("step 3 h=3 attacker claim 100 -> ok | FAIL INV-4 | INV-4: a | b")
	uassert.Equal(t, "| 3 | 3 | `attacker claim 100` | ok | **INV-4** | INV-4\\: a \\| b |\n", row)
}

func TestJSONReads(t *testing.T) {
	uassert.Equal(t, `"a\"b\\c\nd\u0001"`, jsonString("a\"b\\c\nd\x01"))
	uassert.Equal(t, `{"k":1,"s":"v"}`, obj("k", "1", "s", jsonString("v")))
	uassert.Equal(t, `["x","y"]`, strArray([]string{"x", "y"}))
	uassert.Equal(t, "null", RunJSON("run-999999"))
	uassert.True(t, strings.Contains(SummaryJSON("gno.land/r/nobody/x"), `"status":"UNREGISTERED"`))
}
