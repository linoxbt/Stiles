package stiles

import (
	"gno.land/p/stilesdev/stiles/rules"
	"gno.land/p/stilesdev/stiles/spec"
)

// Realm is one registered realm: its declared engine and harness, its
// rulebook history, its suite and its integrity history.
type Realm struct {
	Path         string
	Engine       string // /p/ path of the engine under test
	Harness      string // /p/ path of the harness that drives it
	Admin        address
	RegisteredAt int64
	MinDelay     int64

	factory spec.Factory                               // /p/ top-level func (A1)
	ledger  func(from, limit int) []rules.ActionRecord // realm-declared, read-only use (A5)

	Versions     []RuleVersion // append-only; Versions[i].RuleSet.Version == i+1
	Suite        []SuiteEntry  // at most MaxSuite
	SuiteVersion int

	Prev string // predecessor this realm named at registration
	Next string // successor, set once its predecessor's admin confirms

	LastPass    *PassRef // nil until a full suite pass
	BundleCount int      // Tier B bundles attached (P1)
	LastHash    string

	// Compact string storage (see state.gno).
	records  []string // encodeRecord lines, seq = index+1
	runs     []string // encodeRun: header line, newline, trace
	runKeys  []string // "scenarioHash|ruleVersion", parallel to runs (dedupe)
	findings []string // encodeFinding lines, in confirmation order
}

// RuleVersion is one version of the rulebook.
type RuleVersion struct {
	RuleSet    rules.RuleSet
	ProposedAt int64
	ActivateAt int64
	Proposer   address
	Cancelled  bool
}

// SuiteEntry is one scenario in a realm's suite.
type SuiteEntry struct {
	Hash  string
	Class string // e.g. double-claim, replay, boundary
	Text  string // canonical scenario text
}

// PassRef points at the last full suite pass.
type PassRef struct {
	RuleVersion  int
	SuiteVersion int
	Height       int64
	RunIDs       []string
}

// StepTrace is what happened at one step of a sandbox run. It exists only
// while a run executes; the stored evidence is the trace text built from it.
type StepTrace struct {
	Index  int // zero-based; shown one-based everywhere people read it
	Actor  string
	Op     string
	Args   []string
	Height int64    // sandbox height (relative, starts at 1)
	Err    string   // non-empty when the engine rejected the step
	Failed []string // invariant IDs that failed after this step
	Detail string   // the failed invariants' messages, e.g. a Replay mismatch
}

// sandboxRun is the in-memory result of execute. Never stored.
type sandboxRun struct {
	RuleVersion   int
	RulesText     string // canonical text of that version
	Steps         []StepTrace
	Verdict       string
	FirstFailStep int
	Invariant     string
	Severity      spec.Severity
	Failed        []string        // distinct failed invariant IDs, in order of first failure
	Sevs          []spec.Severity // parallel to Failed
}

// RunRecord is one execution of a scenario against a fresh sandbox, inside a
// transaction, decoded from its stored line. Trace holds every step as text
// (the same text Simulate prints).
type RunRecord struct {
	ID            string
	Realm         string
	Engine        string
	Harness       string
	Scenario      string // hash of the canonical text
	RuleVersion   int
	SuiteVersion  int
	Verdict       string // PASS | VIOLATION
	FirstFailStep int    // zero-based; -1 if none
	Invariant     string // first invariant to fail
	Severity      spec.Severity
	Failed        string // distinct failed invariant IDs, comma-separated
	Runner        address
	Height        int64
	EvidenceHash  string
	Trace         string
}

// Finding is a confirmed, permanent invariant violation, decoded from its stored line.
type Finding struct {
	ID          string
	Realm       string
	Invariant   string
	Severity    spec.Severity
	Scenario    string // hash
	RunID       string
	RuleVersion int
	ConfirmedAt int64
	Note        string
}

// Record is one entry of a realm's append-only, hash-linked history,
// decoded from its stored line.
type Record struct {
	Seq          int64
	Realm        string
	Kind         string
	Ref          string
	RuleVersion  int
	SuiteVersion int
	Height       int64
	PrevHash     string
	Hash         string
}

// Record kinds.
const (
	KindRegistered     = "REGISTERED"
	KindRulesProposed  = "RULES_PROPOSED"
	KindRulesCancelled = "RULES_CANCELLED"
	KindSuiteAdd       = "SUITE_ADD"
	KindRun            = "RUN"
	KindSuitePass      = "SUITE_PASS"
	KindSuiteFail      = "SUITE_FAIL"
	KindFinding        = "FINDING"
	KindSuccessor      = "SUCCESSOR"
	KindNote           = "NOTE"
	KindBundle         = "BUNDLE"
	KindLiveAudit      = "LIVE_AUDIT"
)
