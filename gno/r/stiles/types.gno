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
	Findings    []string // finding IDs, in confirmation order
	BundleCount int      // Tier B bundles attached (P1)
	RecordCount int64
	LastHash    string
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
}

// PassRef points at the last full suite pass.
type PassRef struct {
	RuleVersion  int
	SuiteVersion int
	Height       int64
	RunIDs       []string
}

// ScenarioRec is a scenario stored by the hash of its canonical text.
type ScenarioRec struct {
	Hash    string
	Text    string // canonical
	Class   string // class given when first stored
	Author  address
	AddedAt int64
}

// Finding is a confirmed, permanent invariant violation (written in Phase 2).
type Finding struct {
	ID          string
	Realm       string
	Engine      string
	Invariant   string
	Scenario    string
	RunID       string
	Note        string
	Severity    spec.Severity
	RuleVersion int
	ConfirmedAt int64
}

// Record is one entry of a realm's append-only, hash-linked history.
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
