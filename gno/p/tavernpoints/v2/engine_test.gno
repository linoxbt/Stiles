package tavernpoints

import (
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/p/nt/uassert/v0"
	"gno.land/p/nt/urequire/v0"
	"gno.land/p/stilesdev/stiles/rules"
)

var attacker = testutils.TestAddress("attacker")

func rulesV1(t *testing.T) rules.RuleSet {
	rs, err := rules.Parse("checkin=10/cd100; quest=50/unique; cap=1000")
	urequire.NoError(t, err)
	rs.Version = 1
	return rs
}

// Fixed bug A: the second full claim is refused.
func TestDoubleClaimRefused(t *testing.T) {
	e := New(DefaultBudget)
	rs := rulesV1(t)
	urequire.NoError(t, e.Act(rs, attacker, "quest", "q1", 1))
	urequire.NoError(t, e.Act(rs, attacker, "quest", "q2", 2))
	urequire.NoError(t, e.Claim(attacker, 100))
	uassert.ErrorIs(t, e.Claim(attacker, 100), ErrExceeds)
	a := e.Accounts()[0]
	uassert.Equal(t, int64(100), a.Credits)
	uassert.Equal(t, int64(100), a.Claimed)
}

// Fixed bug B: a replayed nonce is refused by the shared evaluator.
func TestNonceReplayRefused(t *testing.T) {
	e := New(DefaultBudget)
	rs := rulesV1(t)
	urequire.NoError(t, e.Act(rs, attacker, "quest", "q1", 1))
	uassert.ErrorIs(t, e.Act(rs, attacker, "quest", "q1", 2), rules.ErrDuplicateNonce)
	uassert.Equal(t, int64(50), e.Accounts()[0].Points)
	uassert.Equal(t, 1, len(e.Log()))
}

func TestScoresEachActionUnderItsVersion(t *testing.T) {
	e := New(DefaultBudget)
	v1 := rulesV1(t)
	v2, _ := rules.Parse("checkin=10/cd100; quest=40/unique; cap=1000")
	v2.Version = 2
	urequire.NoError(t, e.Act(v1, attacker, "quest", "q1", 1))
	urequire.NoError(t, e.Act(v2, attacker, "quest", "q2", 30))
	log := e.Log()
	uassert.Equal(t, int64(50), log[0].Points)
	uassert.Equal(t, 1, log[0].RuleVersion)
	uassert.Equal(t, int64(40), log[1].Points)
	uassert.Equal(t, 2, log[1].RuleVersion)
}
