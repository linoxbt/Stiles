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

// Bug A: claiming the full balance twice pays twice.
func TestBugADoubleClaim(t *testing.T) {
	e := New(DefaultBudget)
	rs := rulesV1(t)
	urequire.NoError(t, e.Act(rs, attacker, "quest", "q1", 1))
	urequire.NoError(t, e.Act(rs, attacker, "quest", "q2", 2))
	urequire.NoError(t, e.Claim(attacker, 100))
	urequire.NoError(t, e.Claim(attacker, 100)) // should have been refused
	a := e.Accounts()[0]
	uassert.Equal(t, int64(100), a.Points)
	uassert.Equal(t, int64(200), a.Credits)
	uassert.Equal(t, int64(0), a.Claimed)
	_, left := e.Budget()
	uassert.Equal(t, int64(9_800), left)
}

// Bug B: a replayed quest nonce scores again.
func TestBugBNonceReplay(t *testing.T) {
	e := New(DefaultBudget)
	rs := rulesV1(t)
	urequire.NoError(t, e.Act(rs, attacker, "quest", "q1", 1))
	urequire.NoError(t, e.Act(rs, attacker, "quest", "q1", 2)) // should have been refused
	uassert.Equal(t, int64(100), e.Accounts()[0].Points)
	uassert.Equal(t, 2, len(e.Log()))
}

func TestCooldownAndPartialClaim(t *testing.T) {
	e := New(DefaultBudget)
	rs := rulesV1(t)
	urequire.NoError(t, e.Act(rs, attacker, "checkin", "", 1)) // first action at height 1 is allowed
	uassert.ErrorIs(t, e.Act(rs, attacker, "checkin", "", 100), rules.ErrCooldown)
	urequire.NoError(t, e.Act(rs, attacker, "checkin", "", 101))
	uassert.ErrorIs(t, e.Claim(attacker, 21), ErrExceeds)
	uassert.ErrorIs(t, e.Claim(attacker, 0), ErrAmount)
	urequire.NoError(t, e.Claim(attacker, 5)) // a partial claim is recorded
	uassert.Equal(t, int64(5), e.Accounts()[0].Claimed)
	uassert.Equal(t, 1, len(e.Ledger(1, 5)))
	uassert.Equal(t, 0, len(e.Ledger(9, 5)))
}
