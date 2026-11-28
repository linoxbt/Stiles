package spec

import (
	"strings"
	"testing"

	"gno.land/p/nt/uassert/v0"
	"gno.land/p/nt/urequire/v0"
)

func TestParseSteps(t *testing.T) {
	steps, err := Parse("alice checkin; wait 100;  alice   checkin ;attacker claim 300")
	urequire.NoError(t, err)
	urequire.Equal(t, 4, len(steps))
	uassert.Equal(t, "alice", steps[0].Actor)
	uassert.Equal(t, "checkin", steps[0].Op)
	uassert.Equal(t, OpWait, steps[1].Op)
	uassert.Equal(t, "", steps[1].Actor)
	uassert.Equal(t, int64(100), steps[1].WaitBlocks())
	uassert.Equal(t, "300", steps[3].Args[0])
	uassert.Equal(t, "alice checkin; wait 100; alice checkin; attacker claim 300", Encode(steps))
}

// Whitespace variants share one canonical form (and so one scenario hash).
func TestCanonical(t *testing.T) {
	a, _, err := Canonical("attacker quest q1;attacker  quest q1")
	urequire.NoError(t, err)
	b, _, err := Canonical(" attacker quest q1 ; attacker quest q1 ")
	urequire.NoError(t, err)
	uassert.Equal(t, a, b)
	uassert.Equal(t, "attacker quest q1; attacker quest q1", a)
}

// T-S-1: 33 steps, an empty step, 5 args and an unknown alias each fail,
// naming the step.
func TestParseErrors(t *testing.T) {
	long := strings.Repeat("alice checkin; ", 32) + "alice checkin"
	_, err := Parse(long)
	uassert.ErrorContains(t, err, "more than 32 steps")

	cases := []struct{ text, want string }{
		{"alice checkin;; bob checkin", "step 2: empty step"},
		{"alice checkin; bob claim 1 2 3 4 5", "step 2: more than 4 args"},
		{"alice checkin; mallory claim 1", "step 2: unknown actor \"mallory\""},
		{"alice", "step 1: missing op"},
		{"alice Claim", "step 1: op must be"},
		{"wait", "step 1: wait takes one block count"},
		{"wait 0", "step 1: wait count must be"},
		{"wait 007", "step 1: wait count must be"},
		{"alice checkin;", "step 2: empty step"},
		{"", "step 1: empty step"},
		{"alice claim " + strings.Repeat("x", 65), "step 1: arg longer than 64 bytes"},
	}
	for _, c := range cases {
		_, err := Parse(c.text)
		uassert.ErrorContains(t, err, c.want, c.text)
	}
	_, err = Parse(strings.Repeat("a", MaxTextBytes+1))
	uassert.ErrorContains(t, err, "longer than 2000 bytes")
}

// T-S-2: the five aliases map to constant, valid, distinct addresses.
func TestActorAddresses(t *testing.T) {
	seen := map[address]string{}
	for _, a := range Aliases() {
		addr, ok := ActorAddress(a)
		urequire.True(t, ok, a)
		uassert.True(t, addr.IsValid(), a)
		uassert.True(t, strings.HasPrefix(addr.String(), "g1"), a)
		again, _ := ActorAddress(a)
		uassert.Equal(t, addr, again)
		_, dup := seen[addr]
		uassert.False(t, dup, a)
		seen[addr] = a
	}
	uassert.Equal(t, 5, len(seen))
	_, ok := ActorAddress("mallory")
	uassert.False(t, ok)
}

func TestSeverityString(t *testing.T) {
	uassert.Equal(t, "Critical", Critical.String())
	uassert.Equal(t, "Info", Info.String())
	uassert.True(t, High > Medium)
}
