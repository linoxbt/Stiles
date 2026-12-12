package tavernvault

import (
	"strconv"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/p/nt/uassert/v0"
	"gno.land/r/stilesdev/stiles"
	tp1 "gno.land/r/stilesdev/tavernpoints/v1"
	tp2 "gno.land/r/stilesdev/tavernpoints/v2"
)

var admin = testutils.TestAddress("admin")

const (
	v1 = "gno.land/r/stilesdev/tavernpoints/v1"
	v2 = "gno.land/r/stilesdev/tavernpoints/v2"
)

// T-V-1: v1 is refused with VIOLATION_CONFIRMED, v2 is refused while
// UNTESTED, then accepted once its suite passes.
func TestEnrollFollowsStiles(cur realm, t *testing.T) {
	testing.SetRealm(testing.NewUserRealm(admin))
	tp1.RegisterWithStiles(cross(cur))
	stiles.AddToSuite(cross(cur), v1, "attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100", "double-claim")
	stiles.AddToSuite(cross(cur), v1, "attacker quest q1; attacker quest q1", "replay")
	stiles.RunSuite(cross(cur), v1)

	uassert.AbortsWithMessage(t, cur, "NOT_VERIFIED: VIOLATION_CONFIRMED", func() { Enroll(cross(cur), v1) })
	uassert.AbortsWithMessage(t, cur, "NOT_VERIFIED: UNREGISTERED", func() { Enroll(cross(cur), v2) })

	testing.SetRealm(testing.NewUserRealm(admin))
	tp2.RegisterWithStiles(cross(cur))
	stiles.ConfirmSuccessor(cross(cur), v1, v2)
	uassert.AbortsWithMessage(t, cur, "NOT_VERIFIED: UNTESTED", func() { Enroll(cross(cur), v2) })

	stiles.RunSuite(cross(cur), v2)
	Enroll(cross(cur), v2)
	uassert.True(t, IsEnrolled(v2))
	uassert.False(t, IsEnrolled(v1))
	uassert.AbortsWithMessage(t, cur, "ALREADY_ENROLLED: "+v2, func() { Enroll(cross(cur), v2) })
	uassert.True(t, len(Render("")) > 0)
}

// VERIFIED covers only the active rules, and a pending version activates by
// height alone, so a realm with a rule change pending is refused.
func TestEnrollRefusesPendingRules(cur realm, t *testing.T) {
	testing.SetRealm(testing.NewUserRealm(admin))
	if !stiles.IsVerified(v2) { // run alone: set up v1 -> v2 as above
		tp1.RegisterWithStiles(cross(cur))
		stiles.AddToSuite(cross(cur), v1, "attacker quest q1; attacker quest q1", "replay")
		stiles.RunSuite(cross(cur), v1)
		tp2.RegisterWithStiles(cross(cur))
		stiles.ConfirmSuccessor(cross(cur), v1, v2)
		stiles.RunSuite(cross(cur), v2)
	}
	stiles.ProposeRules(cross(cur), v2, "checkin=10/cd100; quest=40/unique; cap=1000")
	uassert.True(t, stiles.IsVerified(v2))
	n := Count()
	_, at := stiles.PendingRules(v2)
	uassert.AbortsWithMessage(t, cur, "RULE_CHANGE_PENDING: rules v2 activate at block "+strconv.FormatInt(at, 10),
		func() { Enroll(cross(cur), v2) })
	uassert.Equal(t, n, Count())
}
