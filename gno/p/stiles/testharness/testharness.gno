// Package testharness holds harnesses for Stiles' own tests. It is never
// deployed. Each one misbehaves in a specific way Stiles must survive.
package testharness

import (
	"chain"
	"errors"
	"strings"

	"gno.land/p/stilesdev/stiles/rules"
	"gno.land/p/stilesdev/stiles/spec"
)

// counter counts "add" ops; "boom" panics; "bad" breaks INV-T.
type counter struct {
	n, logged int64
	invs      int // number of invariants to report
	dupIDs    bool
	panicInv  bool
	longErr   bool
	badInv    string // "id", "sev", "nil", "desc", "reserved": one malformed invariant
}

func (c *counter) Reset(rs rules.RuleSet) { c.n, c.logged = 0, 0 }

func (c *counter) Apply(actor address, op string, args []string, height int64) error {
	switch op {
	case "add":
		c.n++
		c.logged++
		if len(args) > 0 {
			args[0] = "MUTATED" // must not reach Stiles' trace
		}
		return nil
	case "bad":
		c.n++
		return nil
	case "boom":
		panic("boom")
	case "loud":
		return errors.New(strings.Repeat("x", 500))
	case "forge":
		// The event is attributed to this harness package, not r/stiles
		// (z5_forged_event_filetest). Events are hints; reads are the truth.
		chain.Emit("FindingConfirmed", "finding", "fnd-forged", "invariant", "INV-FAKE")
		return nil
	}
	return errors.New("unknown op " + op)
}

func (c *counter) Invariants() []spec.Invariant {
	out := []spec.Invariant{{ID: "INV-T", Severity: spec.Medium, Desc: "n equals logged adds", Check: func() error {
		if c.panicInv && c.n > 1 {
			panic("invariant blew up")
		}
		if c.n != c.logged {
			return errors.New("n != logged")
		}
		return nil
	}}}
	for i := 1; i < c.invs; i++ {
		id := "INV-X" + string(rune('A'+i))
		if c.dupIDs {
			id = "INV-T"
		}
		out = append(out, spec.Invariant{ID: id, Severity: spec.Low, Desc: "always holds", Check: func() error { return nil }})
	}
	ok := func() error { return nil }
	switch c.badInv {
	case "id":
		out = append(out, spec.Invariant{ID: "inv x|y", Severity: spec.Low, Desc: "bad id", Check: ok})
	case "sev":
		out = append(out, spec.Invariant{ID: "INV-S", Severity: spec.Severity(9), Desc: "bad severity", Check: ok})
	case "nil":
		out = append(out, spec.Invariant{ID: "INV-N", Severity: spec.Low, Desc: "no check"})
	case "desc":
		out = append(out, spec.Invariant{ID: "INV-D", Severity: spec.Low, Desc: "line one\n| ## injected", Check: ok})
	case "reserved":
		out = append(out, spec.Invariant{ID: "RULES-REPRODUCE", Severity: spec.Info, Desc: "shadow", Check: ok})
	}
	return out
}

func (c *counter) Ledger() []rules.ActionRecord { return nil }
func (c *counter) Scores() []rules.ActorScore   { return nil }

// Counter: "boom" panics inside Apply; "bad" breaks a Medium invariant.
func Counter() spec.Harness { return &counter{invs: 1} }

// PanickyInvariant: its invariant panics once n > 1.
func PanickyInvariant() spec.Harness { return &counter{invs: 1, panicInv: true} }

// TooManyInvariants reports MaxInvariants+1 invariants.
func TooManyInvariants() spec.Harness { return &counter{invs: spec.MaxInvariants + 1} }

// DuplicateIDs reports two invariants with the same ID.
func DuplicateIDs() spec.Harness { return &counter{invs: 2, dupIDs: true} }

// BadID, BadSeverity, NilCheck, BadDesc and Reserved each add one malformed
// invariant that Stiles must refuse.
func BadID() spec.Harness       { return &counter{invs: 1, badInv: "id"} }
func BadSeverity() spec.Harness { return &counter{invs: 1, badInv: "sev"} }
func NilCheck() spec.Harness    { return &counter{invs: 1, badInv: "nil"} }
func BadDesc() spec.Harness     { return &counter{invs: 1, badInv: "desc"} }
func Reserved() spec.Harness    { return &counter{invs: 1, badInv: "reserved"} }

// Nil returns no harness at all.
func Nil() spec.Harness { return nil }

// PanicFactory panics while building the harness.
func PanicFactory() spec.Harness { panic("factory blew up") }
