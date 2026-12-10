package stiles

import (
	"chain/runtime"
	"strconv"
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/p/nt/uassert/v0"
	"gno.land/p/nt/urequire/v0"
	"gno.land/p/stilesdev/stiles/rules"
	"gno.land/p/stilesdev/stiles/spec"
)

var (
	admin    = testutils.TestAddress("admin")
	stranger = testutils.TestAddress("stranger")
)

const (
	engineV1  = "gno.land/p/demo/tavernpoints/v1"
	harnessV1 = "gno.land/p/demo/tavernpoints/v1/harness"
	rulesV1   = "checkin=10/cd100; quest=50/unique; cap=1000"
	rulesV2   = "checkin=10/cd100; quest=40/unique; cap=1000"
	s5        = "attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100"
	s6        = "attacker quest q1; attacker quest q1"
)

// Phase 1 never calls these; Phase 2 adds real harnesses.
func nopFactory() spec.Harness                       { return nil }
func nopLedger(from, limit int) []rules.ActionRecord { return nil }

// testing.SetRealm applies to the frame that calls it, so tests call it
// directly in the frame that makes the crossing call.

func register(cur realm, path, prev string) {
	testing.SetRealm(testing.NewCodeRealm(path))
	Register(cross(cur), admin, engineV1, harnessV1, nopFactory, nopLedger, rulesV1, 20, prev)
}

// T-ST-1: a user can't register.
func TestRegisterRejectsUser(cur realm, t *testing.T) {
	testing.SetRealm(testing.NewUserRealm(admin))
	uassert.AbortsWithMessage(t, cur, ErrNotRealm, func() {
		Register(cross(cur), admin, engineV1, harnessV1, nopFactory, nopLedger, rulesV1, 20, "")
	})
	uassert.Equal(t, StatusUnregistered, StatusOf("gno.land/r/test/t1"))
}

// FR-01 and T-ST-2: the realm registers itself, once.
func TestRegisterSelfOnce(cur realm, t *testing.T) {
	path := "gno.land/r/test/t2"
	register(cur, path, "")
	uassert.Equal(t, StatusRegistered, StatusOf(path))
	uassert.Equal(t, admin, AdminOf(path))
	uassert.Equal(t, 1, ActiveVersion(path))
	uassert.Equal(t, rulesV1, ActiveRules(path).Encode())
	uassert.Equal(t, 1, ActiveRules(path).Version)
	uassert.Equal(t, KindRegistered, Latest(path).Kind)

	uassert.AbortsWithMessage(t, cur, ErrDuplicate+": "+path, func() { register(cur, path, "") })
}

// FR-02: every registration guard leaves state unchanged.
func TestRegisterGuards(cur realm, t *testing.T) {
	path := "gno.land/r/test/guards"
	cases := []struct {
		name, want, engine, harness, rulesText string
		f                                      spec.Factory
		l                                      func(int, int) []rules.ActionRecord
		delay                                  int64
		a                                      address
	}{
		{"empty engine", ErrBadPath + ": engine must be a gno.land/p/ package path", "", harnessV1, rulesV1, nopFactory, nopLedger, 20, admin},
		{"realm engine", ErrBadPath + ": engine must be a gno.land/p/ package path", "gno.land/r/demo/x", harnessV1, rulesV1, nopFactory, nopLedger, 20, admin},
		{"empty harness", ErrBadPath + ": harness must be a gno.land/p/ package path", engineV1, "", rulesV1, nopFactory, nopLedger, 20, admin},
		{"newline engine", ErrBadPath + ": engine must be a gno.land/p/ package path", "gno.land/p/x/e\nstatus:VERIFIED", harnessV1, rulesV1, nopFactory, nopLedger, 20, admin},
		{"markup engine", ErrBadPath + ": engine must be a gno.land/p/ package path", "gno.land/p/x/**e**", harnessV1, rulesV1, nopFactory, nopLedger, 20, admin},
		{"userinfo engine", ErrBadPath + ": engine must be a gno.land/p/ package path", "@evil.example/p/x", harnessV1, rulesV1, nopFactory, nopLedger, 20, admin},
		{"dot-host engine", ErrBadPath + ": engine must be a gno.land/p/ package path", ".evil.example/p/x", harnessV1, rulesV1, nopFactory, nopLedger, 20, admin},
		{"other host engine", ErrBadPath + ": engine must be a gno.land/p/ package path", "evil.example/p/x/e", harnessV1, rulesV1, nopFactory, nopLedger, 20, admin},
		{"dotdot engine", ErrBadPath + ": engine must be a gno.land/p/ package path", "gno.land/p/x/../e", harnessV1, rulesV1, nopFactory, nopLedger, 20, admin},
		{"uppercase engine", ErrBadPath + ": engine must be a gno.land/p/ package path", "gno.land/p/X/e", harnessV1, rulesV1, nopFactory, nopLedger, 20, admin},
		{"namespace only", ErrBadPath + ": engine must be a gno.land/p/ package path", "gno.land/p/x", harnessV1, rulesV1, nopFactory, nopLedger, 20, admin},
		{"markup harness", ErrBadPath + ": harness must be a gno.land/p/ package path", engineV1, "gno.land/p/x/h)[x](https://evil.example", rulesV1, nopFactory, nopLedger, 20, admin},
		{"bad admin", ErrBadAdmin, engineV1, harnessV1, rulesV1, nopFactory, nopLedger, 20, address("nope")},
		{"nil factory", ErrNilFactory, engineV1, harnessV1, rulesV1, nil, nopLedger, 20, admin},
		{"nil ledger", ErrNilLedger, engineV1, harnessV1, rulesV1, nopFactory, nil, 20, admin},
		{"delay below floor", ErrDelay + ": minDelay must be 10..1000000 blocks", engineV1, harnessV1, rulesV1, nopFactory, nopLedger, 9, admin},
		{"bad rules", ErrRulesParse + ": rules: entry 1: expected name=value", engineV1, harnessV1, "checkin", nopFactory, nopLedger, 20, admin},
	}
	for _, c := range cases {
		testing.SetRealm(testing.NewCodeRealm(path))
		uassert.AbortsWithMessage(t, cur, c.want, func() {
			Register(cross(cur), c.a, c.engine, c.harness, c.f, c.l, c.rulesText, c.delay, "")
		}, c.name)
	}
	seventeen := ""
	for i := 0; i < 17; i++ {
		if i > 0 {
			seventeen += "; "
		}
		seventeen += "k" + string("abcdefghijklmnopq"[i]) + "=1"
	}
	testing.SetRealm(testing.NewCodeRealm(path))
	uassert.AbortsContains(t, cur, "more than 16 actions", func() {
		Register(cross(cur), admin, engineV1, harnessV1, nopFactory, nopLedger, seventeen, 20, "")
	})
	uassert.Equal(t, StatusUnregistered, StatusOf(path))
}

// T-ST-3: only the admin proposes, in a direct call, one pending at a time.
func TestProposeRulesAuthorization(cur realm, t *testing.T) {
	path := "gno.land/r/test/t3"
	register(cur, path, "")

	testing.SetRealm(testing.NewUserRealm(stranger))
	uassert.AbortsWithMessage(t, cur, ErrNotAdmin, func() { ProposeRules(cross(cur), path, rulesV2) })
	// The admin acting through some realm is not a direct call.
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/test/proxy"))
	uassert.AbortsWithMessage(t, cur, ErrNotAdmin, func() { ProposeRules(cross(cur), path, rulesV2) })

	testing.SetRealm(testing.NewUserRealm(admin))
	uassert.AbortsWithMessage(t, cur, ErrNoChange, func() { ProposeRules(cross(cur), path, rulesV1) })
	h := runtime.ChainHeight()
	v := ProposeRules(cross(cur), path, rulesV2)
	uassert.Equal(t, 2, v)
	pv, at := PendingRules(path)
	uassert.Equal(t, 2, pv)
	uassert.Equal(t, h+20, at)
	uassert.Equal(t, KindRulesProposed, Latest(path).Kind)
	uassert.Equal(t, "v2: quest.points 50 -> 40", Latest(path).Ref)
	uassert.Equal(t, FlagRuleChangePending, strings.Join(Flags(path), ","))

	testing.SetRealm(testing.NewUserRealm(admin))
	uassert.AbortsWithMessage(t, cur, ErrPendingExists, func() { ProposeRules(cross(cur), path, rulesV1) })
}

// T-ST-4: the new version activates by height, with no transaction.
func TestActivationByHeight(cur realm, t *testing.T) {
	path := "gno.land/r/test/t4"
	register(cur, path, "")
	testing.SetRealm(testing.NewUserRealm(admin))
	ProposeRules(cross(cur), path, rulesV2)
	uassert.Equal(t, 1, ActiveVersion(path))
	testing.SkipHeights(19)
	uassert.Equal(t, 1, ActiveVersion(path))
	uassert.Equal(t, rulesV1, ActiveRules(path).Encode())
	testing.SkipHeights(1)
	uassert.Equal(t, 2, ActiveVersion(path))
	uassert.Equal(t, rulesV2, ActiveRules(path).Encode())
	uassert.Equal(t, 2, ActiveRules(path).Version)
	uassert.Equal(t, 0, len(Flags(path)))
	// History keeps every version.
	uassert.Equal(t, rulesV1, RulesText(path, 1))
	uassert.Equal(t, rulesV2, RulesText(path, 2))
}

// FR-27: a cancelled version never activates and stays in history.
func TestCancelRules(cur realm, t *testing.T) {
	path := "gno.land/r/test/cancel"
	register(cur, path, "")
	testing.SetRealm(testing.NewUserRealm(admin))
	uassert.AbortsWithMessage(t, cur, ErrNoPending, func() { CancelRules(cross(cur), path) })
	ProposeRules(cross(cur), path, rulesV2)
	testing.SetRealm(testing.NewUserRealm(stranger))
	uassert.AbortsWithMessage(t, cur, ErrNotAdmin, func() { CancelRules(cross(cur), path) })
	testing.SetRealm(testing.NewUserRealm(admin))
	CancelRules(cross(cur), path)
	uassert.Equal(t, KindRulesCancelled, Latest(path).Kind)
	testing.SkipHeights(25)
	uassert.Equal(t, 1, ActiveVersion(path))
	uassert.Equal(t, rulesV2, RulesText(path, 2))
	// A new proposal is version 3.
	testing.SetRealm(testing.NewUserRealm(admin))
	uassert.Equal(t, 3, ProposeRules(cross(cur), path, "checkin=10/cd100; quest=30/unique; cap=1000"))
}

// FR-07: the suite, by canonical scenario hash.
func TestAddToSuite(cur realm, t *testing.T) {
	path := "gno.land/r/test/suite"
	register(cur, path, "")

	testing.SetRealm(testing.NewUserRealm(stranger))
	uassert.AbortsWithMessage(t, cur, ErrNotAdmin, func() { AddToSuite(cross(cur), path, s5, "double-claim") })

	testing.SetRealm(testing.NewUserRealm(admin))
	uassert.Equal(t, 1, AddToSuite(cross(cur), path, s5, "double-claim"))
	uassert.Equal(t, StatusUntested, StatusOf(path))
	uassert.Equal(t, KindSuiteAdd, Latest(path).Kind)
	uassert.Equal(t, ScenarioHash(s5), Latest(path).Ref)

	testing.SetRealm(testing.NewUserRealm(admin))
	// A whitespace variant is the same scenario.
	uassert.AbortsWithMessage(t, cur, ErrInSuite+": "+ScenarioHash(s5), func() {
		AddToSuite(cross(cur), path, "attacker quest q1;attacker  quest q2; attacker claim 100; attacker claim 100", "double-claim")
	})
	uassert.AbortsWithMessage(t, cur, ErrScenarioParse+": scenario: step 2: unknown actor \"mallory\" (use admin, alice, attacker, bob, carol)", func() {
		AddToSuite(cross(cur), path, "alice checkin; mallory claim 1", "boundary")
	})
	uassert.AbortsContains(t, cur, ErrBadClass, func() { AddToSuite(cross(cur), path, s6, "Replay!") })

	for i := 2; i <= MaxSuite; i++ {
		testing.SetRealm(testing.NewUserRealm(admin))
		AddToSuite(cross(cur), path, "alice claim "+strconv.Itoa(i), "boundary")
	}
	uassert.Equal(t, MaxSuite, SuiteVersionOf(path))
	testing.SetRealm(testing.NewUserRealm(admin))
	uassert.AbortsWithMessage(t, cur, ErrSuiteFull, func() { AddToSuite(cross(cur), path, s6, "replay") })
	uassert.True(t, strings.HasPrefix(SuiteText(path), ScenarioHash(s5)+" double-claim "+s5))
}

// T-ST-11 (the transitions Phase 1 can drive; Run-driven ones come in Phase 2).
// LastPass and findings are set directly here, standing in for RunSuite and Run.
func TestStatusTransitions(cur realm, t *testing.T) {
	v1 := "gno.land/r/test/status/v1"
	v2 := "gno.land/r/test/status/v2"
	uassert.Equal(t, StatusUnregistered, StatusOf(v1))
	register(cur, v1, "")
	uassert.Equal(t, StatusRegistered, StatusOf(v1))
	testing.SetRealm(testing.NewUserRealm(admin))
	AddToSuite(cross(cur), v1, s5, "double-claim")
	uassert.Equal(t, StatusUntested, StatusOf(v1))
	uassert.False(t, IsVerified(v1))

	r := mustRealm(v1)
	r.LastPass = &PassRef{RuleVersion: 1, SuiteVersion: 1}
	uassert.Equal(t, StatusVerified, StatusOf(v1))
	uassert.True(t, IsVerified(v1))

	testing.SetRealm(testing.NewUserRealm(admin))
	AddToSuite(cross(cur), v1, s6, "replay") // suite changed since the pass
	uassert.Equal(t, StatusOutdated, StatusOf(v1))
	r.LastPass = &PassRef{RuleVersion: 1, SuiteVersion: 2}
	uassert.Equal(t, StatusVerified, StatusOf(v1))

	testing.SetRealm(testing.NewUserRealm(admin))
	ProposeRules(cross(cur), v1, rulesV2)
	uassert.Equal(t, StatusVerified, StatusOf(v1)) // pending, flagged, still verified
	uassert.Equal(t, FlagRuleChangePending, strings.Join(Flags(v1), ","))
	testing.SkipHeights(20)
	uassert.Equal(t, StatusOutdated, StatusOf(v1)) // activation alone flips it

	addFinding(r, "fnd-low", spec.Low, ScenarioHash(s6))
	uassert.Equal(t, StatusOutdated, StatusOf(v1))
	uassert.Equal(t, FlagLowFindings, strings.Join(Flags(v1), ","))
	addFinding(r, "fnd-high", spec.High, ScenarioHash(s5))
	uassert.Equal(t, StatusViolationConfirmed, StatusOf(v1))
	uassert.Equal(t, 1, OpenFindings(v1, spec.High))
	uassert.Equal(t, 2, OpenFindings(v1, spec.Low))

	register(cur, v2, v1)
	testing.SetRealm(testing.NewUserRealm(admin))
	ConfirmSuccessor(cross(cur), v1, v2)
	uassert.Equal(t, StatusSuperseded, StatusOf(v1))
	uassert.Equal(t, FlagLowFindings+","+FlagViolationHistory, strings.Join(Flags(v1), ","))
	uassert.Equal(t, StatusUntested, StatusOf(v2)) // inherited a suite, not yet run
}

// addFinding stands in for a Run that confirmed a finding (status tests only).
func addFinding(r *Realm, invariant string, sev spec.Severity, scenario string) {
	findLoc.add(r.Path + "|" + strconv.Itoa(r.findings.size()))
	r.findings.add(encodeFinding(Finding{
		ID: "fnd-" + strconv.Itoa(findLoc.size()), Invariant: invariant, Severity: sev, Scenario: scenario,
	}))
	r.dedupe.Set("f|"+invariant+"|"+scenario, true)
	r.sevCount[int(sev)]++
}

// T-ST-12: successors need the same admin and the old admin's direct confirmation.
func TestSuccessorLink(cur realm, t *testing.T) {
	v1 := "gno.land/r/test/succ/v1"
	v2 := "gno.land/r/test/succ/v2"
	v3 := "gno.land/r/test/succ/v3"
	squat := "gno.land/r/evil/squat"
	registerV1(cur, v1)
	testing.SetRealm(testing.NewUserRealm(admin))
	AddToSuite(cross(cur), v1, "alice checkin", "normal")
	testing.SetRealm(testing.NewUserRealm(admin))
	AddToSuite(cross(cur), v1, s5, "double-claim")
	challenge := "attacker quest q9; attacker quest q9" // a challenge, in no suite
	Run(cross(cur), v1, challenge)                      // confirms RULES-REPRODUCE on v1

	// A successor must name the same admin.
	testing.SetRealm(testing.NewCodeRealm(v2))
	uassert.AbortsWithMessage(t, cur, ErrSuccessorAdmin, func() {
		Register(cross(cur), stranger, engineV1, harnessV1, nopFactory, nopLedger, rulesV1, 20, v1)
	})
	register(cur, v2, v1)
	// Naming v1 alone changes nothing until v1's admin confirms.
	uassert.Equal(t, "", SuccessorOf(v1))
	uassert.Equal(t, StatusViolationConfirmed, StatusOf(v1))

	// Another deployer can name v1's admin and v1, but can't confirm, so can't claim or block the link.
	register(cur, squat, v1)
	testing.SetRealm(testing.NewUserRealm(stranger))
	uassert.AbortsWithMessage(t, cur, ErrNotAdmin, func() { ConfirmSuccessor(cross(cur), v1, squat) })
	// The admin acting through another realm is not a direct call.
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/evil/proxy"))
	uassert.AbortsWithMessage(t, cur, ErrNotAdmin, func() { ConfirmSuccessor(cross(cur), v1, v2) })
	testing.SetRealm(testing.NewUserRealm(admin))
	uassert.AbortsWithMessage(t, cur, ErrNotSuccessor+": gno.land/r/test/t2 did not name "+v1, func() {
		ConfirmSuccessor(cross(cur), v1, "gno.land/r/test/t2")
	})

	testing.SetRealm(testing.NewUserRealm(admin))
	ConfirmSuccessor(cross(cur), v1, v2)
	uassert.Equal(t, v2, SuccessorOf(v1))
	uassert.Equal(t, v1, PredecessorOf(v2))
	uassert.Equal(t, StatusSuperseded, StatusOf(v1))
	uassert.Equal(t, KindSuccessor, Latest(v1).Kind)
	uassert.Equal(t, KindSuccessor, Latest(v2).Kind)

	// v2 inherits the finding's scenario first, then v1's suite.
	lines := strings.Split(SuiteText(v2), "\n")
	urequire.Equal(t, 3, len(lines))
	uassert.True(t, strings.HasPrefix(lines[0], ScenarioHash(challenge)+" finding"), lines[0])
	uassert.True(t, strings.HasPrefix(lines[1], ScenarioHash("alice checkin")+" normal"), lines[1])
	uassert.True(t, strings.HasPrefix(lines[2], ScenarioHash(s5)+" double-claim"), lines[2])
	uassert.Equal(t, 1, SuiteVersionOf(v2))
	uassert.Equal(t, StatusUntested, StatusOf(v2))

	// The link is set once.
	testing.SetRealm(testing.NewUserRealm(admin))
	uassert.AbortsWithMessage(t, cur, ErrAlreadySuperseded+": "+v1, func() { ConfirmSuccessor(cross(cur), v1, squat) })
	testing.SetRealm(testing.NewCodeRealm(v3))
	uassert.AbortsWithMessage(t, cur, ErrAlreadySuperseded+": "+v1, func() {
		Register(cross(cur), admin, engineV1, harnessV1, nopFactory, nopLedger, rulesV1, 20, v1)
	})
	// A different admin can't succeed v2.
	testing.SetRealm(testing.NewCodeRealm(v3))
	uassert.AbortsWithMessage(t, cur, ErrSuccessorAdmin, func() {
		Register(cross(cur), stranger, engineV1, harnessV1, nopFactory, nopLedger, rulesV1, 20, v2)
	})
}

// T-ST-13: every record hash recomputes from the dump, and the chain is unbroken.
func TestRecordChain(cur realm, t *testing.T) {
	path := "gno.land/r/test/chain"
	register(cur, path, "")
	testing.SetRealm(testing.NewUserRealm(admin))
	AddToSuite(cross(cur), path, s5, "double-claim")
	testing.SetRealm(testing.NewUserRealm(admin))
	ProposeRules(cross(cur), path, rulesV2)
	testing.SetRealm(testing.NewUserRealm(admin))
	CancelRules(cross(cur), path)

	lines := strings.Split(RecordsText(path, 1, 100), "\n")
	urequire.Equal(t, 4, len(lines))
	prev := ""
	for i, line := range lines {
		f := strings.Split(line, "|")
		urequire.Equal(t, 8, len(f), line)
		seq, _ := strconv.ParseInt(f[0], 10, 64)
		rv, _ := strconv.Atoi(f[3])
		sv, _ := strconv.Atoi(f[4])
		h, _ := strconv.ParseInt(f[5], 10, 64)
		uassert.Equal(t, int64(i+1), seq)
		uassert.Equal(t, prev, f[6], "prevHash links to the previous record")
		uassert.Equal(t, RecordHash(f[6], path, f[1], f[2], rv, sv, h, seq), f[7])
		prev = f[7]
	}
	uassert.Equal(t, prev, Latest(path).Hash)
	uassert.Equal(t, "REGISTERED,SUITE_ADD,RULES_PROPOSED,RULES_CANCELLED", kinds(lines))
}

func kinds(lines []string) string {
	out := []string{}
	for _, l := range lines {
		out = append(out, strings.Split(l, "|")[1])
	}
	return strings.Join(out, ",")
}

// No function sets status, and the realm holds no coins (T-ST-10 grep check lives in scripts/test.sh).
func TestReadsOnUnknownRealm(t *testing.T) {
	uassert.Equal(t, StatusUnregistered, StatusOf("gno.land/r/nobody/here"))
	uassert.False(t, IsVerified("gno.land/r/nobody/here"))
	uassert.Equal(t, 0, OpenFindings("gno.land/r/nobody/here", spec.Info))
	uassert.Equal(t, 0, len(Flags("gno.land/r/nobody/here")))
}
