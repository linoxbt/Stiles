// PKGPATH: gno.land/r/demo/script
package script

import (
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/stilesdev/stiles"
	tp1 "gno.land/r/stilesdev/tavernpoints/v1"
	tp2 "gno.land/r/stilesdev/tavernpoints/v2"
)

const (
	v1 = "gno.land/r/stilesdev/tavernpoints/v1"
	v2 = "gno.land/r/stilesdev/tavernpoints/v2"
)

var suite = []struct{ text, class string }{
	{"alice checkin; wait 100; alice checkin; alice quest q1; alice claim 30", "normal"},
	{"alice checkin; alice checkin", "boundary"},
	{"bob claim 10", "unauthorised"},
	{"alice quest q1; alice claim 51; alice claim abc", "boundary+malformed"},
	{"attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100", "double-claim"},
	{"attacker quest q1; attacker quest q1", "replay"},
}

// T-ST-18: the same suite finds exactly two violations on v1 and none on v2.
func main(cur realm) {
	admin := testutils.TestAddress("admin")
	testing.SetRealm(testing.NewUserRealm(admin))
	tp1.RegisterWithStiles(cross(cur))
	for _, s := range suite {
		stiles.AddToSuite(cross(cur), v1, s.text, s.class)
	}
	println("v1:", stiles.RunSuite(cross(cur), v1), stiles.StatusOf(v1))

	// The fix is a new version: v2 names v1, and v1's admin confirms the link.
	tp2.RegisterWithStiles(cross(cur))
	stiles.ConfirmSuccessor(cross(cur), v1, v2)
	println("v1:", stiles.StatusOf(v1), stiles.Flags(v1)[0])
	println("v2:", stiles.StatusOf(v2), "inherited", strings.Count(stiles.SuiteText(v2), "\n")+1, "suite scenarios")
	println("v2:", stiles.RunSuite(cross(cur), v2), stiles.StatusOf(v2))

	// A patron earns under rules v1.
	patron := testutils.TestAddress("patron")
	testing.SetRealm(testing.NewUserRealm(patron))
	tp2.Quest(cross(cur), "q1")

	// A fair rule change still waits in public, and verification goes out of date.
	testing.SetRealm(testing.NewUserRealm(admin))
	println("proposed: v", stiles.ProposeRules(cross(cur), v2, "checkin=10/cd100; quest=40/unique; cap=1000"))
	println("v2:", stiles.StatusOf(v2), stiles.Flags(v2)[0])
	testing.SkipHeights(25)
	println("v2 after 25 blocks:", stiles.StatusOf(v2), "active rules v", stiles.ActiveVersion(v2))
	println("v2:", stiles.RunSuite(cross(cur), v2), stiles.StatusOf(v2))

	// New actions score under v2; the earlier one keeps its v1 points.
	testing.SetRealm(testing.NewUserRealm(patron))
	tp2.Quest(cross(cur), "q2")
	for _, rec := range tp2.Ledger(0, 10) {
		println("ledger:", rec.Kind, rec.Nonce, "rules v", rec.RuleVersion, "points", rec.Points)
	}
	println(stiles.AuditLive(v2, 0, 200))
}

// Output:
// v1: FAIL 2/6 VIOLATION_CONFIRMED
// v1: SUPERSEDED VIOLATION_HISTORY
// v2: UNTESTED inherited 6 suite scenarios
// v2: PASS 6/6 VERIFIED
// proposed: v 2
// v2: VERIFIED RULE_CHANGE_PENDING
// v2 after 25 blocks: OUTDATED active rules v 2
// v2: PASS 6/6 VERIFIED
// ledger: quest q1 rules v 1 points 50
// ledger: quest q2 rules v 2 points 40
// audited records 1-2 of gno.land/r/stilesdev/tavernpoints/v2: no mismatches
