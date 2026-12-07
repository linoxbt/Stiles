package stiles

import (
	"chain"
	"chain/runtime"
	"strconv"
	"strings"

	"gno.land/p/stilesdev/stiles/rules"
	"gno.land/p/stilesdev/stiles/spec"
)

// Register records the calling realm. Only a realm can register, and only
// itself: the registered path is the caller's own package path.
//
// prev names a predecessor this realm fixes. The link only takes effect when
// the predecessor's admin confirms it with ConfirmSuccessor, so no other realm
// can claim or block a successor link.
func Register(cur realm, admin address, engine, harness string, f spec.Factory,
	ledger func(from, limit int) []rules.ActionRecord, rulesText string, minDelay int64, prev string) {
	caller := cur.Previous()
	path := caller.PkgPath()
	if caller.IsUser() || !caller.IsCode() || path == "" || strings.Contains(path, "#") {
		fail(ErrNotRealm, "")
	}
	if _, ok := getRealm(path); ok {
		fail(ErrDuplicate, path)
	}
	if !isPurePath(engine) {
		fail(ErrBadPath, "engine must be a /p/ path")
	}
	if !isPurePath(harness) {
		fail(ErrBadPath, "harness must be a /p/ path")
	}
	if !admin.IsValid() {
		fail(ErrBadAdmin, "")
	}
	if f == nil {
		fail(ErrNilFactory, "")
	}
	if ledger == nil {
		fail(ErrNilLedger, "")
	}
	if minDelay < MinDelayFloor || minDelay > MaxMinDelay {
		fail(ErrDelay, "minDelay must be "+strconv.Itoa(MinDelayFloor)+".."+strconv.Itoa(MaxMinDelay)+" blocks")
	}
	rs, err := rules.Parse(rulesText)
	if err != nil {
		fail(ErrRulesParse, err.Error())
	}
	if prev != "" {
		p, ok := getRealm(prev)
		if !ok {
			fail(ErrUnknownRealm, prev)
		}
		if p.Next != "" {
			fail(ErrAlreadySuperseded, prev)
		}
		if p.Admin != admin {
			fail(ErrSuccessorAdmin, "")
		}
	}

	h := runtime.ChainHeight()
	rs.Version = 1
	r := &Realm{
		Path:         path,
		Engine:       engine,
		Harness:      harness,
		Admin:        admin,
		RegisteredAt: h,
		MinDelay:     minDelay,
		factory:      f,
		ledger:       ledger,
		Versions:     []RuleVersion{{RuleSet: rs, ProposedAt: h, ActivateAt: h, Proposer: admin}},
		Prev:         prev,
	}
	realms.Set(path, r)
	appendRecord(r, KindRegistered, engine, 1)
	chain.Emit("Registered", "path", path, "engine", engine, "harness", harness,
		"admin", admin.String(), "prev", prev)
}

// ConfirmSuccessor links prevPath to nextPath. It must be a direct call by
// the predecessor's admin, and nextPath must have named prevPath when it
// registered. The successor inherits every scenario that confirmed a finding
// on the predecessor, then the predecessor's suite, up to MaxSuite.
func ConfirmSuccessor(cur realm, prevPath, nextPath string) {
	p := mustRealm(prevPath)
	mustAdmin(cur, p)
	n := mustRealm(nextPath)
	if n.Prev != prevPath {
		fail(ErrNotSuccessor, nextPath+" did not name "+prevPath)
	}
	if n.Admin != p.Admin {
		fail(ErrSuccessorAdmin, "")
	}
	if p.Next != "" {
		fail(ErrAlreadySuperseded, prevPath)
	}
	if n.Next != "" {
		fail(ErrSuccessorSuperseded, nextPath)
	}

	added := 0
	for _, line := range p.findings {
		f := decodeFinding(p.Path, line)
		if text, ok := scenarioOfRun(p, f.RunID); ok && addInherited(n, SuiteEntry{Hash: f.Scenario, Class: suiteClass(p, f.Scenario), Text: text}) {
			added++
		}
	}
	for _, e := range p.Suite {
		if addInherited(n, e) {
			added++
		}
	}
	if added > 0 {
		n.SuiteVersion++
	}
	p.Next = nextPath
	appendRecord(p, KindSuccessor, nextPath, activeVersion(p))
	appendRecord(n, KindSuccessor, prevPath+" (inherited "+strconv.Itoa(added)+" scenarios)", activeVersion(n))
	chain.Emit("SuccessorLinked", "prev", prevPath, "next", nextPath, "inherited", strconv.Itoa(added))
}

func addInherited(r *Realm, e SuiteEntry) bool {
	if len(r.Suite) >= MaxSuite || inSuite(r, e.Hash) {
		return false
	}
	r.Suite = append(r.Suite, e)
	return true
}

// suiteClass is the scenario's class in r's suite, or "finding" for a challenge.
func suiteClass(r *Realm, hash string) string {
	for _, e := range r.Suite {
		if e.Hash == hash {
			return e.Class
		}
	}
	return "finding"
}

// scenarioOfRun reads the canonical scenario text from a run's trace.
func scenarioOfRun(r *Realm, runID string) (string, bool) {
	run, ok := findRun(r, runID)
	if !ok {
		return "", false
	}
	for _, line := range strings.Split(run.Trace, "\n") {
		if strings.HasPrefix(line, "scenario ") {
			return line[len("scenario "):], true
		}
	}
	return "", false
}

func isPurePath(p string) bool {
	i := strings.Index(p, "/p/")
	return i > 0 && !strings.Contains(p[:i], "/") && len(p) > i+3 && !strings.ContainsAny(p, " ;|#")
}
