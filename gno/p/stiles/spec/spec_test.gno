package spec

import (
	"strconv"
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
		{"alice wait 5", "step 1: wait takes no actor"},
		{"alice claim a|b", "step 1: args may use only"},
		{"alice claim a`b", "step 1: args may use only"},
		{"alice claim ->", "step 1: args may use only"},
		{"alice quest q(1)", "step 1: args may use only"},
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

// Every accepted scenario survives re-encoding: same steps, same hash.
func TestCanonicalRoundTrip(t *testing.T) {
	texts := []string{
		"alice checkin; wait 100; bob claim 5",
		"carol quest q1.a:b_c-d",
		" attacker  claim 1 ;wait 1",
	}
	// Generated scenarios over every allowed arg character.
	chars := "abcXYZ019_.:-"
	for i := 0; i < 40; i++ {
		arg := ""
		for j := 0; j <= i%7; j++ {
			arg += string(chars[(i*7+j*3)%len(chars)])
		}
		texts = append(texts, Aliases()[i%5]+"  op"+string(rune('a'+i%26))+" "+arg+" ;  wait "+strconv.Itoa(i+1))
	}
	for _, text := range texts {
		canon, _, err := Canonical(text)
		urequire.NoError(t, err, text)
		again, _, err := Canonical(canon)
		urequire.NoError(t, err, canon)
		uassert.Equal(t, canon, again)
	}
}

func TestValidInvariantID(t *testing.T) {
	for _, id := range []string{"INV-1", "A", "RULES-REPRODUCE", "X0123456789ABCDE"} {
		uassert.True(t, ValidInvariantID(id), id)
	}
	for _, id := range []string{"", "inv-1", "INV 1", "INV|1", "INV-1\n", "X0123456789ABCDEF", "INV_1"} {
		uassert.False(t, ValidInvariantID(id), id)
	}
}

func TestSeverityValid(t *testing.T) {
	for s := Info; s <= Critical; s++ {
		uassert.True(t, s.Valid(), s.String())
	}
	uassert.False(t, Severity(-1).Valid())
	uassert.False(t, Severity(5).Valid())
}
