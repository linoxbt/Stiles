// PKGPATH: gno.land/r/demo/gasbench
package gasbench

import (
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/p/stilesdev/stiles/rules"
	h2 "gno.land/p/stilesdev/tavernpoints/v2/harness"
	"gno.land/r/stilesdev/stiles"
)

const self = "gno.land/r/demo/gasbench"

func ledger(from, limit int) []rules.ActionRecord { return nil }

// T-ST-16: the worst case the caps allow, 10 scenarios of 32 steps, in one RunSuite.
func main(cur realm) {
	admin := testutils.TestAddress("admin")
	stiles.Register(cross(cur), admin, "gno.land/p/stilesdev/tavernpoints/v2",
		"gno.land/p/stilesdev/tavernpoints/v2/harness", h2.New, ledger,
		"checkin=10/cd100; quest=50/unique; cap=1000", 20, "")
	testing.SetRealm(testing.NewUserRealm(admin))
	for _, s := range []string{
		"alice quest z0; bob claim 1; alice quest q1; bob claim 1; alice quest q2; bob claim 1; alice quest q3; bob claim 1; alice quest q4; bob claim 1; alice quest q5; bob claim 1; alice quest q6; bob claim 1; alice quest q7; bob claim 1; alice quest q8; bob claim 1; alice quest q9; bob claim 1; alice quest q10; bob claim 1; alice quest q11; bob claim 1; alice quest q12; bob claim 1; alice quest q13; bob claim 1; alice quest q14; bob claim 1; alice quest q15; bob claim 1",
		"alice quest z1; bob claim 1; alice quest q1; bob claim 1; alice quest q2; bob claim 1; alice quest q3; bob claim 1; alice quest q4; bob claim 1; alice quest q5; bob claim 1; alice quest q6; bob claim 1; alice quest q7; bob claim 1; alice quest q8; bob claim 1; alice quest q9; bob claim 1; alice quest q10; bob claim 1; alice quest q11; bob claim 1; alice quest q12; bob claim 1; alice quest q13; bob claim 1; alice quest q14; bob claim 1; alice quest q15; bob claim 1",
		"alice quest z2; bob claim 1; alice quest q1; bob claim 1; alice quest q2; bob claim 1; alice quest q3; bob claim 1; alice quest q4; bob claim 1; alice quest q5; bob claim 1; alice quest q6; bob claim 1; alice quest q7; bob claim 1; alice quest q8; bob claim 1; alice quest q9; bob claim 1; alice quest q10; bob claim 1; alice quest q11; bob claim 1; alice quest q12; bob claim 1; alice quest q13; bob claim 1; alice quest q14; bob claim 1; alice quest q15; bob claim 1",
		"alice quest z3; bob claim 1; alice quest q1; bob claim 1; alice quest q2; bob claim 1; alice quest q3; bob claim 1; alice quest q4; bob claim 1; alice quest q5; bob claim 1; alice quest q6; bob claim 1; alice quest q7; bob claim 1; alice quest q8; bob claim 1; alice quest q9; bob claim 1; alice quest q10; bob claim 1; alice quest q11; bob claim 1; alice quest q12; bob claim 1; alice quest q13; bob claim 1; alice quest q14; bob claim 1; alice quest q15; bob claim 1",
		"alice quest z4; bob claim 1; alice quest q1; bob claim 1; alice quest q2; bob claim 1; alice quest q3; bob claim 1; alice quest q4; bob claim 1; alice quest q5; bob claim 1; alice quest q6; bob claim 1; alice quest q7; bob claim 1; alice quest q8; bob claim 1; alice quest q9; bob claim 1; alice quest q10; bob claim 1; alice quest q11; bob claim 1; alice quest q12; bob claim 1; alice quest q13; bob claim 1; alice quest q14; bob claim 1; alice quest q15; bob claim 1",
		"alice quest z5; bob claim 1; alice quest q1; bob claim 1; alice quest q2; bob claim 1; alice quest q3; bob claim 1; alice quest q4; bob claim 1; alice quest q5; bob claim 1; alice quest q6; bob claim 1; alice quest q7; bob claim 1; alice quest q8; bob claim 1; alice quest q9; bob claim 1; alice quest q10; bob claim 1; alice quest q11; bob claim 1; alice quest q12; bob claim 1; alice quest q13; bob claim 1; alice quest q14; bob claim 1; alice quest q15; bob claim 1",
		"alice quest z6; bob claim 1; alice quest q1; bob claim 1; alice quest q2; bob claim 1; alice quest q3; bob claim 1; alice quest q4; bob claim 1; alice quest q5; bob claim 1; alice quest q6; bob claim 1; alice quest q7; bob claim 1; alice quest q8; bob claim 1; alice quest q9; bob claim 1; alice quest q10; bob claim 1; alice quest q11; bob claim 1; alice quest q12; bob claim 1; alice quest q13; bob claim 1; alice quest q14; bob claim 1; alice quest q15; bob claim 1",
		"alice quest z7; bob claim 1; alice quest q1; bob claim 1; alice quest q2; bob claim 1; alice quest q3; bob claim 1; alice quest q4; bob claim 1; alice quest q5; bob claim 1; alice quest q6; bob claim 1; alice quest q7; bob claim 1; alice quest q8; bob claim 1; alice quest q9; bob claim 1; alice quest q10; bob claim 1; alice quest q11; bob claim 1; alice quest q12; bob claim 1; alice quest q13; bob claim 1; alice quest q14; bob claim 1; alice quest q15; bob claim 1",
		"alice quest z8; bob claim 1; alice quest q1; bob claim 1; alice quest q2; bob claim 1; alice quest q3; bob claim 1; alice quest q4; bob claim 1; alice quest q5; bob claim 1; alice quest q6; bob claim 1; alice quest q7; bob claim 1; alice quest q8; bob claim 1; alice quest q9; bob claim 1; alice quest q10; bob claim 1; alice quest q11; bob claim 1; alice quest q12; bob claim 1; alice quest q13; bob claim 1; alice quest q14; bob claim 1; alice quest q15; bob claim 1",
		"alice quest z9; bob claim 1; alice quest q1; bob claim 1; alice quest q2; bob claim 1; alice quest q3; bob claim 1; alice quest q4; bob claim 1; alice quest q5; bob claim 1; alice quest q6; bob claim 1; alice quest q7; bob claim 1; alice quest q8; bob claim 1; alice quest q9; bob claim 1; alice quest q10; bob claim 1; alice quest q11; bob claim 1; alice quest q12; bob claim 1; alice quest q13; bob claim 1; alice quest q14; bob claim 1; alice quest q15; bob claim 1",
	} {
		stiles.AddToSuite(cross(cur), self, s, "load")
	}
	println(stiles.RunSuite(cross(cur), self))
}

// Output:
// PASS 10/10
