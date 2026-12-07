package stiles

import (
	"chain"
	"chain/runtime"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"strconv"
	"strings"

	"gno.land/p/stilesdev/stiles/rules"
	"gno.land/p/stilesdev/stiles/spec"
)

const (
	VerdictPass       = "PASS"
	VerdictViolation  = "VIOLATION"
	InvRulesReproduce = "RULES-REPRODUCE"

	maxErrLen    = 120
	maxDetailLen = 300
)

// Run executes a scenario against a fresh sandbox of the realm's engine,
// inside this transaction, and stores the trace. Anyone may call it. Each
// distinct invariant that fails becomes a permanent Finding. The same
// scenario under the same rule version can only be run once per realm.
func Run(cur realm, path, text string) string {
	r := mustRealm(path)
	canon, steps, err := spec.Canonical(text)
	if err != nil {
		fail(ErrScenarioParse, err.Error())
	}
	run, _ := runScenario(r, canon, steps, cur.Previous().Address(), true)
	return run.ID
}

// RunSuite runs every scenario in the realm's suite under the active rules,
// reusing runs already recorded. If all pass and the realm has no High or
// Critical finding, the pass is recorded and the status becomes VERIFIED.
// Returns "PASS n/n" or "FAIL k/n" (k = failed scenarios).
func RunSuite(cur realm, path string) string {
	r := mustRealm(path)
	if len(r.Suite) == 0 {
		fail(ErrEmptySuite, "")
	}
	runner := cur.Previous().Address()
	ids := make([]string, 0, len(r.Suite))
	failed := 0
	for _, e := range r.Suite {
		steps, err := spec.Parse(e.Text)
		if err != nil {
			fail(ErrScenarioParse, err.Error())
		}
		run, _ := runScenario(r, e.Text, steps, runner, false)
		ids = append(ids, run.ID)
		if run.Verdict != VerdictPass {
			failed++
		}
	}
	n := strconv.Itoa(len(r.Suite))
	rv := activeVersion(r)
	if failed == 0 && countFindings(r, spec.High, spec.Critical) == 0 {
		r.LastPass = &PassRef{RuleVersion: rv, SuiteVersion: r.SuiteVersion, Height: runtime.ChainHeight(), RunIDs: ids}
		summary := "PASS " + n + "/" + n
		appendRecord(r, KindSuitePass, summary, rv)
		chain.Emit("SuiteRun", "path", path, "result", summary, "suiteVersion", strconv.Itoa(r.SuiteVersion))
		return summary
	}
	summary := "FAIL " + strconv.Itoa(failed) + "/" + n
	appendRecord(r, KindSuiteFail, summary, rv)
	chain.Emit("SuiteRun", "path", path, "result", summary, "suiteVersion", strconv.Itoa(r.SuiteVersion))
	return summary
}

// Simulate runs a scenario exactly as Run would, under the active rules,
// and writes nothing. Its output equals RunTrace of a later Run of the
// same scenario under the same rule version. Free through qeval.
func Simulate(path, text string) string {
	r := mustRealm(path)
	canon, steps, err := spec.Canonical(text)
	if err != nil {
		fail(ErrScenarioParse, err.Error())
	}
	rv := r.Versions[activeVersion(r)-1]
	return formatTrace(r, execute(r, rv, steps), canon)
}

// runScenario returns the existing run for (realm, scenario, rule version),
// or executes and records a new one with its findings.
func runScenario(r *Realm, canon string, steps []spec.Step, runner address, dupFails bool) (*RunRecord, bool) {
	hash := ScenarioHash(canon)
	v := activeVersion(r)
	key := hash + "|" + strconv.Itoa(v)
	for i, k := range r.runKeys {
		if k == key {
			run := decodeRun(r, r.runs[i])
			if dupFails {
				fail(ErrDupRun, run.ID)
			}
			return run, true
		}
	}
	sr := execute(r, r.Versions[v-1], steps)
	trace := formatTrace(r, sr, canon)

	runLoc = append(runLoc, r.Path+"|"+strconv.Itoa(len(r.runs)))
	run := &RunRecord{
		ID:            "run-" + strconv.Itoa(len(runLoc)),
		Realm:         r.Path,
		Engine:        r.Engine,
		Harness:       r.Harness,
		Scenario:      hash,
		RuleVersion:   v,
		SuiteVersion:  r.SuiteVersion,
		Verdict:       sr.Verdict,
		FirstFailStep: sr.FirstFailStep,
		Invariant:     sr.Invariant,
		Severity:      sr.Severity,
		Failed:        strings.Join(sr.Failed, ","),
		Runner:        runner,
		Height:        runtime.ChainHeight(),
		EvidenceHash:  evidenceHash(trace, r.SuiteVersion),
		Trace:         trace,
	}
	r.runs = append(r.runs, encodeRun(run))
	r.runKeys = append(r.runKeys, key)
	appendRecord(r, KindRun, run.ID+" "+run.Verdict, v)
	chain.Emit("RunRecorded", "path", r.Path, "run", run.ID, "verdict", run.Verdict, "scenario", hash)

	for i, inv := range sr.Failed {
		confirmFinding(r, run, inv, sr.Sevs[i])
	}
	return run, false
}

// confirmFinding records a finding once per (realm, invariant, scenario).
func confirmFinding(r *Realm, run *RunRecord, inv string, sev spec.Severity) {
	for _, line := range r.findings {
		if f := decodeFinding(r.Path, line); f.Invariant == inv && f.Scenario == run.Scenario {
			return
		}
	}
	findLoc = append(findLoc, r.Path+"|"+strconv.Itoa(len(r.findings)))
	f := Finding{
		ID:          "fnd-" + strconv.Itoa(len(findLoc)),
		Realm:       r.Path,
		Invariant:   inv,
		Severity:    sev,
		Scenario:    run.Scenario,
		RunID:       run.ID,
		RuleVersion: run.RuleVersion,
		ConfirmedAt: runtime.ChainHeight(),
	}
	r.findings = append(r.findings, encodeFinding(f))
	appendRecord(r, KindFinding, f.ID+" "+inv+" "+sev.String(), run.RuleVersion)
	chain.Emit("FindingConfirmed", "path", r.Path, "finding", f.ID, "invariant", inv,
		"severity", sev.String(), "run", run.ID)
}

// execute is shared by Run and Simulate. The sandbox h is created here and is
// unreachable after return, so it is never persisted. Sandbox heights are
// relative (start at 1), which makes every run deterministic.
func execute(r *Realm, rv RuleVersion, steps []spec.Step) *sandboxRun {
	h := buildHarness(r, rv.RuleSet)
	invs := collectInvariants(h, rv.RuleSet)
	run := &sandboxRun{
		RuleVersion:   rv.RuleSet.Version,
		RulesText:     rv.RuleSet.Encode(),
		FirstFailStep: -1,
		Verdict:       VerdictPass,
	}
	height := int64(1)
	for i, st := range steps {
		tr := StepTrace{Index: i, Actor: st.Actor, Op: st.Op, Args: copyArgs(st.Args), Height: height}
		if st.Op == spec.OpWait {
			height += st.WaitBlocks()
			run.Steps = append(run.Steps, tr)
			continue
		}
		addr, _ := spec.ActorAddress(st.Actor) // spec.Parse accepts known aliases only
		if err := safeApply(h, addr, st.Op, copyArgs(st.Args), height); err != nil {
			tr.Err = truncate(err.Error(), maxErrLen)
		}
		var details []string
		for _, inv := range invs {
			err := safeCheck(inv.Check)
			if err == nil {
				continue
			}
			tr.Failed = append(tr.Failed, inv.ID)
			details = append(details, inv.ID+": "+err.Error())
			if !contains(run.Failed, inv.ID) {
				run.Failed = append(run.Failed, inv.ID)
				run.Sevs = append(run.Sevs, inv.Severity)
			}
			if inv.Severity > run.Severity {
				run.Severity = inv.Severity
			}
		}
		tr.Detail = truncate(strings.Join(details, "; "), maxDetailLen)
		if len(tr.Failed) > 0 && run.FirstFailStep < 0 {
			run.FirstFailStep, run.Invariant = i, tr.Failed[0]
			run.Verdict = VerdictViolation
		}
		run.Steps = append(run.Steps, tr)
		height++
	}
	return run
}

func buildHarness(r *Realm, rs rules.RuleSet) spec.Harness {
	var h spec.Harness
	if err := safeCall(func() { h = r.factory() }); err != nil {
		fail(ErrHarness, "factory: "+err.Error())
	}
	if h == nil {
		fail(ErrHarness, "factory returned nil")
	}
	if err := safeCall(func() { h.Reset(rs.Copy()) }); err != nil {
		fail(ErrHarness, "reset: "+err.Error())
	}
	return h
}

// collectInvariants copies the harness's invariants, checks them, and adds
// RULES-REPRODUCE, which recomputes every score from the published rules.
func collectInvariants(h spec.Harness, rs rules.RuleSet) []spec.Invariant {
	var got []spec.Invariant
	if err := safeCall(func() { got = h.Invariants() }); err != nil {
		fail(ErrHarness, "invariants: "+err.Error())
	}
	if len(got) > spec.MaxInvariants {
		fail(ErrHarness, "more than "+strconv.Itoa(spec.MaxInvariants)+" invariants")
	}
	out := make([]spec.Invariant, 0, len(got)+1)
	seen := map[string]bool{}
	for _, inv := range got {
		if inv.ID == "" || inv.ID == InvRulesReproduce || seen[inv.ID] || inv.Check == nil {
			fail(ErrHarness, "invariant IDs must be unique and non-empty, with a Check")
		}
		seen[inv.ID] = true
		out = append(out, inv)
	}
	version := rs.Version
	frozen := rs.Copy()
	return append(out, spec.Invariant{
		ID:       InvRulesReproduce,
		Severity: spec.High,
		Desc:     "Every score can be recomputed from the published rules",
		Check: func() error {
			log := h.Ledger()
			lookup := func(v int) (rules.RuleSet, bool) {
				if v != version {
					return rules.RuleSet{}, false
				}
				return frozen.Copy(), true
			}
			if ms := rules.Replay(log, lookup); len(ms) > 0 {
				msg := ms[0].String()
				if len(ms) > 1 {
					msg += " (+" + strconv.Itoa(len(ms)-1) + " more)"
				}
				return errors.New(msg)
			}
			if !rules.EqualScores(rules.Totals(log), h.Scores()) {
				return errors.New("engine scores differ from the ledger's totals")
			}
			return nil
		},
	})
}

// formatTrace is the canonical, human-readable evidence for a run. Simulate
// returns it; RunTrace rebuilds it from stored data; EvidenceHash hashes it.
func formatTrace(r *Realm, run *sandboxRun, canon string) string {
	lines := []string{
		"realm " + r.Path,
		"engine " + r.Engine,
		"harness " + r.Harness,
		"rules v" + strconv.Itoa(run.RuleVersion) + " " + run.RulesText,
		"scenario " + canon,
	}
	for _, st := range run.Steps {
		head := "step " + strconv.Itoa(st.Index+1) + " h=" + strconv.FormatInt(st.Height, 10) + " "
		if st.Op == spec.OpWait {
			lines = append(lines, head+"wait "+strings.Join(st.Args, " "))
			continue
		}
		line := head + strings.TrimSpace(st.Actor+" "+st.Op+" "+strings.Join(st.Args, " ")) + " -> "
		if st.Err == "" {
			line += "ok"
		} else {
			line += "rejected: " + st.Err
		}
		if len(st.Failed) > 0 {
			line += " | FAIL " + strings.Join(st.Failed, ",") + " | " + st.Detail
		}
		lines = append(lines, line)
	}
	if run.Verdict == VerdictPass {
		lines = append(lines, "verdict PASS")
	} else {
		lines = append(lines, "verdict VIOLATION at step "+strconv.Itoa(run.FirstFailStep+1)+
			"; failed "+strings.Join(run.Failed, ",")+"; severity "+run.Severity.String())
	}
	return strings.Join(lines, "\n")
}

// evidenceHash binds the trace (realm, engine, harness, rules, scenario,
// every step) and the suite version: hex(sha256(trace + "\nsuite v" + n)).
func evidenceHash(trace string, suiteVersion int) string {
	sum := sha256.Sum256([]byte(trace + "\nsuite v" + strconv.Itoa(suiteVersion)))
	return hex.EncodeToString(sum[:])
}

func safeApply(h spec.Harness, actor address, op string, args []string, height int64) (err error) {
	defer func() {
		if x := recover(); x != nil {
			err = errors.New("PANIC: " + panicText(x))
		}
	}()
	return h.Apply(actor, op, args, height)
}

func safeCheck(check func() error) (err error) {
	defer func() {
		if x := recover(); x != nil {
			err = errors.New("PANIC: " + panicText(x))
		}
	}()
	return check()
}

func safeCall(fn func()) (err error) {
	defer func() {
		if x := recover(); x != nil {
			err = errors.New("PANIC: " + panicText(x))
		}
	}()
	fn()
	return nil
}

func panicText(x any) string {
	switch v := x.(type) {
	case string:
		return v
	case error:
		return v.Error()
	}
	return "non-string panic value"
}

func getRun(id string) (*RunRecord, bool) {
	r, i, ok := locate(runLoc, "run-", id)
	if !ok || i >= len(r.runs) {
		return nil, false
	}
	return decodeRun(r, r.runs[i]), true
}

func findRun(r *Realm, id string) (*RunRecord, bool) {
	run, ok := getRun(id)
	if !ok || run.Realm != r.Path {
		return nil, false
	}
	return run, true
}

func getFinding(id string) (Finding, bool) {
	r, i, ok := locate(findLoc, "fnd-", id)
	if !ok || i >= len(r.findings) {
		return Finding{}, false
	}
	return decodeFinding(r.Path, r.findings[i]), true
}

func copyArgs(a []string) []string {
	out := make([]string, len(a))
	copy(out, a)
	return out
}

func truncate(s string, n int) string {
	if len(s) <= n {
		return s
	}
	return s[:n] + "..."
}

func contains(list []string, s string) bool {
	for _, x := range list {
		if x == s {
			return true
		}
	}
	return false
}
