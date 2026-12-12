package stiles

import (
	"errors"
	"strconv"
	"strings"
	"testing"
	"unicode/utf8"

	"gno.land/p/nt/uassert/v0"
	"gno.land/p/stilesdev/stiles/rules"
	"gno.land/p/stilesdev/stiles/spec"
)

// brk: "X brk N" breaks INV-N (N in 1..9) for the rest of the run.
type brk struct{ broken map[int]bool }

func (b *brk) Reset(rs rules.RuleSet) { b.broken = map[int]bool{} }
func (b *brk) Apply(actor address, op string, args []string, height int64) error {
	if op != "brk" || len(args) != 1 {
		return errors.New("unknown op")
	}
	n, err := strconv.Atoi(args[0])
	if err != nil {
		return err
	}
	b.broken[n] = true
	return nil
}
func (b *brk) Invariants() []spec.Invariant {
	var out []spec.Invariant
	for i := 1; i <= 9; i++ {
		k := i
		out = append(out, spec.Invariant{ID: "INV-" + strconv.Itoa(k), Severity: spec.Medium, Desc: "not broken",
			Check: func() error {
				if b.broken[k] {
					return errors.New("broken")
				}
				return nil
			}})
	}
	return out
}
func (b *brk) Ledger() []rules.ActionRecord { return nil }
func (b *brk) Scores() []rules.ActorScore   { return nil }
func brkFactory() spec.Harness              { return &brk{} }

// A long line of successors can always be extended: an invariant broken
// again on a later version keeps the scenario that first broke it, so the
// required regressions never outgrow the invariants (review of Dec 12).
func TestLineNeverOutgrowsItsSuite(cur realm, t *testing.T) {
	p := "gno.land/r/rv3/line/v"
	for i := 1; i <= 4; i++ {
		prev := ""
		if i > 1 {
			prev = p + strconv.Itoa(i-1)
		}
		aReg(cur, p+strconv.Itoa(i), brkFactory, aE2, aH2, prev, aNopLedger)
	}
	testing.SetRealm(testing.NewUserRealm(aAdmin))
	for k := 1; k <= 9; k++ {
		Run(cross(cur), p+"1", "alice brk "+strconv.Itoa(k))
	}
	testing.SetRealm(testing.NewUserRealm(aAdmin))
	ConfirmSuccessor(cross(cur), p+"1", p+"2")
	uassert.Equal(t, 9, len(mustRealm(p+"2").required))
	// New scenarios breaking the same invariants on v2 and v3 add nothing.
	testing.SetRealm(testing.NewUserRealm(aEvil))
	Run(cross(cur), p+"2", "bob brk 1")
	testing.SetRealm(testing.NewUserRealm(aAdmin))
	ConfirmSuccessor(cross(cur), p+"2", p+"3")
	uassert.Equal(t, 9, len(mustRealm(p+"3").required))
	testing.SetRealm(testing.NewUserRealm(aEvil))
	Run(cross(cur), p+"3", "carol brk 2")
	testing.SetRealm(testing.NewUserRealm(aAdmin))
	r := revive(func() { ConfirmSuccessor(cross(cur), p+"3", p+"4") })
	uassert.True(t, r == nil, "v3 -> v4 must link")
	n := mustRealm(p + "4")
	uassert.Equal(t, 9, len(n.required))
	uassert.Equal(t, 9, len(n.brokenIDs))
	uassert.True(t, inSuite(n, mustRealm(p + "2").required[0]), "the scenario that first broke INV-1 is still required")
}

func TestAuditLineIsBounded(t *testing.T) {
	uassert.Equal(t, "a b c", auditLine("a\rb\tc"))
	long := auditLine(strings.Repeat("é", 150)) // 300 bytes
	uassert.True(t, len(long) <= maxAuditLine+3, "bounded")
	uassert.True(t, strings.HasSuffix(long, "..."), "marked as cut")
	uassert.True(t, utf8.ValidString(long), "never splits a character")
}
