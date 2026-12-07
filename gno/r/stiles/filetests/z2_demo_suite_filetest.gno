// PKGPATH: gno.land/r/demo/tavernpoints/v1
package tavernpoints

import (
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/p/stilesdev/stiles/rules"
	h1 "gno.land/p/stilesdev/tavernpoints/v1/harness"
	"gno.land/r/stilesdev/stiles"
)

const self = "gno.land/r/demo/tavernpoints/v1"

func ledger(from, limit int) []rules.ActionRecord { return nil }

// The demo on v1: register, add S1-S6, run the suite. Both exploits confirm.
func main(cur realm) {
	admin := testutils.TestAddress("admin")
	stiles.Register(cross(cur), admin, "gno.land/p/stilesdev/tavernpoints/v1",
		"gno.land/p/stilesdev/tavernpoints/v1/harness", h1.New, ledger,
		"checkin=10/cd100; quest=50/unique; cap=1000", 20, "")

	suite := []string{
		"alice checkin; wait 100; alice checkin; alice quest q1; alice claim 30",
		"alice checkin; alice checkin",
		"bob claim 10",
		"alice quest q1; alice claim 51; alice claim abc",
		"attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100",
		"attacker quest q1; attacker quest q1",
	}
	testing.SetRealm(testing.NewUserRealm(admin))
	for _, s := range suite {
		stiles.AddToSuite(cross(cur), self, s, "demo")
	}
	println(stiles.RunSuite(cross(cur), self))
	println(stiles.StatusOf(self))
	for _, id := range stiles.FindingIDs(self) {
		println(stiles.FindingText(id))
	}
	println(stiles.RunTrace("run-5"))
}

// Output:
// FAIL 2/6
// VIOLATION_CONFIRMED
// fnd-1 gno.land/r/demo/tavernpoints/v1 INV-4 High 8bad5fbe9161ae19bc98a907a2b2ddfcf55b07a22882180ca035b746eba63a2b run-5 1 123
// fnd-2 gno.land/r/demo/tavernpoints/v1 INV-2 Critical 8bad5fbe9161ae19bc98a907a2b2ddfcf55b07a22882180ca035b746eba63a2b run-5 1 123
// fnd-3 gno.land/r/demo/tavernpoints/v1 RULES-REPRODUCE High f7a7445970c0ef3a92ed7e05e5d3e7059e7bde5a6bf4144c6c6afaf5c195d3dd run-6 1 123
// realm gno.land/r/demo/tavernpoints/v1
// engine gno.land/p/stilesdev/tavernpoints/v1
// harness gno.land/p/stilesdev/tavernpoints/v1/harness
// rules v1 checkin=10/cd100; quest=50/unique; cap=1000
// scenario attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100
// step 1 h=1 attacker quest q1 -> ok
// step 2 h=2 attacker quest q2 -> ok
// step 3 h=3 attacker claim 100 -> ok | FAIL INV-4 | INV-4: g1tzpstykqdqucv98s268vzs5wznazrerpmrv8l4: claimed 0 != credits 100
// step 4 h=4 attacker claim 100 -> ok | FAIL INV-2,INV-4 | INV-2: g1tzpstykqdqucv98s268vzs5wznazrerpmrv8l4: credits 200 > points 100; INV-4: g1tzpstykqdqucv98s268vzs5wznazrerpmrv8l4: claimed 0 != credits 200
// verdict VIOLATION at step 3; failed INV-4,INV-2; severity Critical
