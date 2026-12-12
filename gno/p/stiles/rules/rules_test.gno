package rules

import (
	"strconv"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/p/nt/uassert/v0"
	"gno.land/p/nt/urequire/v0"
)

var (
	alice = testutils.TestAddress("alice")
	bob   = testutils.TestAddress("bob")
)

const (
	v1Text = "checkin=10/cd100; quest=50/unique; cap=1000"
	v2Text = "checkin=10/cd100; quest=40/unique; cap=1000"
)

func mustParse(t *testing.T, s string) RuleSet {
	rs, err := Parse(s)
	urequire.NoError(t, err)
	return rs
}

func rec(seq int64, actor address, kind, nonce string, h int64, pts int64) ActionRecord {
	return ActionRecord{Seq: seq, Actor: actor, Kind: kind, Nonce: nonce, Height: h, RuleVersion: 1, Points: pts}
}

// T-R-1: Parse(Encode(rs)) == rs for 20 generated rule sets.
func TestRoundTripGenerated(t *testing.T) {
	seed := uint64(7)
	next := func(n int64) int64 {
		seed = seed*6364136223846793005 + 1442695040888963407
		return int64((seed >> 33) % uint64(n))
	}
	letters := "abcdefghijklmnopqrstuvwxyz"
	for i := 0; i < 20; i++ {
		n := int(next(MaxActions)) + 1
		text := ""
		used := map[string]bool{}
		for j := 0; j < n; j++ {
			kind := ""
			for k := int64(0); k < next(MaxKindLen)+1; k++ {
				kind += string(letters[next(26)])
			}
			if used[kind] || kind == "cap" {
				continue
			}
			used[kind] = true
			if text != "" {
				text += "; "
			}
			text += kind + "=" + strconv.FormatInt(next(MaxPoints+1), 10)
			if next(2) == 1 {
				text += "/cd" + strconv.FormatInt(next(500)+1, 10)
			}
			if next(2) == 1 {
				text += "/unique"
			}
		}
		if next(2) == 1 {
			text += "; cap=" + strconv.FormatInt(next(5000)+1, 10)
		}
		rs := mustParse(t, text)
		back := mustParse(t, rs.Encode())
		uassert.Equal(t, rs.Encode(), back.Encode(), "case "+strconv.Itoa(i))
		uassert.Equal(t, len(rs.Actions), len(back.Actions))
		for j := range rs.Actions {
			uassert.True(t, rs.Actions[j] == back.Actions[j], "action mismatch in case "+strconv.Itoa(i))
		}
		uassert.Equal(t, rs.UserCap, back.UserCap)
	}
}

func TestParseCanonicalOrder(t *testing.T) {
	rs := mustParse(t, " quest = 50/unique ;checkin=10/cd100;cap=1000")
	uassert.Equal(t, v1Text, rs.Encode())
	uassert.Equal(t, 0, rs.Version)
}

func TestParseErrors(t *testing.T) {
	cases := []struct{ text, want string }{
		{"", "entry 1: empty entry"},
		{"checkin=10;", "entry 2: empty entry"},
		{"checkin", "entry 1: expected name=value"},
		{"Checkin=10", "entry 1: kind must be"},
		{"checkin=10; checkin=5", "entry 2: kind checkin set twice"},
		{"checkin=10001", "out of range"},
		{"checkin=-1", "not a number"},
		{"checkin=010", "leading zero"},
		{"checkin=10/cd0", "cooldown: out of range"},
		{"checkin=10/fast", "unknown flag fast"},
		{"checkin=10/unique/unique", "unique set twice"},
		{"checkin=10; cap=0", "cap: out of range"},
		{"checkin=10; cap=5; cap=6", "cap set twice"},
		{"cap=10", "at least one action"},
	}
	for _, c := range cases {
		_, err := Parse(c.text)
		uassert.ErrorContains(t, err, c.want, c.text)
	}
	many := ""
	for i := 0; i < MaxActions+1; i++ {
		if many != "" {
			many += "; "
		}
		many += "k" + string("abcdefghijklmnopqrstuvwxyz"[i]) + "=1"
	}
	_, err := Parse(many)
	uassert.ErrorContains(t, err, "more than 16 actions")
}

// T-R-2: a duplicate nonce under UniqueNonce scores 0 with ErrDuplicateNonce.
func TestScoreDuplicateNonce(t *testing.T) {
	rs := mustParse(t, v1Text)
	prior := []ActionRecord{rec(1, alice, "quest", "q1", 1, 50)}
	pts, err := Score(rs, prior, rec(2, alice, "quest", "q1", 2, 0))
	uassert.ErrorIs(t, err, ErrDuplicateNonce)
	uassert.Equal(t, int64(0), pts)
	// Another actor may use the same nonce; another nonce is fine too.
	pts, err = Score(rs, prior, rec(2, bob, "quest", "q1", 2, 0))
	uassert.NoError(t, err)
	uassert.Equal(t, int64(50), pts)
	pts, err = Score(rs, prior, rec(2, alice, "quest", "q2", 2, 0))
	uassert.NoError(t, err)
	uassert.Equal(t, int64(50), pts)
}

// T-R-3: within the cooldown is rejected; exactly at it is accepted.
func TestScoreCooldownBoundary(t *testing.T) {
	rs := mustParse(t, v1Text)
	prior := []ActionRecord{rec(1, alice, "checkin", "", 1, 10)}
	_, err := Score(rs, prior, rec(2, alice, "checkin", "", 100, 0))
	uassert.ErrorIs(t, err, ErrCooldown)
	pts, err := Score(rs, prior, rec(2, alice, "checkin", "", 101, 0))
	uassert.NoError(t, err)
	uassert.Equal(t, int64(10), pts)
}

// The first action at sandbox height 1 is never blocked by a cooldown.
func TestScoreFirstActionAtLowHeight(t *testing.T) {
	rs := mustParse(t, v1Text)
	pts, err := Score(rs, nil, rec(1, alice, "checkin", "", 1, 0))
	uassert.NoError(t, err)
	uassert.Equal(t, int64(10), pts)
}

// T-R-4: 990 + 50 under cap 1,000 awards 10; at the cap it awards 0.
func TestScoreCapClamps(t *testing.T) {
	rs := mustParse(t, v1Text)
	prior := []ActionRecord{rec(1, alice, "quest", "q0", 1, 990)}
	pts, err := Score(rs, prior, rec(2, alice, "quest", "q1", 2, 0))
	uassert.NoError(t, err)
	uassert.Equal(t, int64(10), pts)
	prior = append(prior, rec(2, alice, "quest", "q1", 2, 10))
	pts, err = Score(rs, prior, rec(3, alice, "quest", "q2", 3, 0))
	uassert.NoError(t, err)
	uassert.Equal(t, int64(0), pts)
}

func TestScoreUnknownKind(t *testing.T) {
	rs := mustParse(t, v1Text)
	_, err := Score(rs, nil, rec(1, alice, "dance", "", 1, 0))
	uassert.ErrorIs(t, err, ErrUnknownKind)
}

// T-R-5: Replay on a log with a replayed nonce reports one Mismatch{Want 0, Got 50}.
func TestReplayFindsReplayedNonce(t *testing.T) {
	rs := mustParse(t, v1Text)
	rs.Version = 1
	lookup := func(v int) (RuleSet, bool) { return rs, v == 1 }
	log := []ActionRecord{
		rec(1, alice, "quest", "q1", 1, 50),
		rec(2, alice, "quest", "q1", 2, 50), // the v1 engine's bug B
		rec(3, alice, "checkin", "", 3, 10),
	}
	ms := Replay(log, lookup)
	urequire.Equal(t, 1, len(ms))
	uassert.Equal(t, int64(2), ms[0].Seq)
	uassert.Equal(t, int64(0), ms[0].Want)
	uassert.Equal(t, int64(50), ms[0].Got)
	uassert.Equal(t, ErrDuplicateNonce.Error(), ms[0].Reason)

	// An honest log replays clean.
	uassert.Equal(t, 0, len(Replay(log[:1], lookup)))
	// An unknown version is a mismatch, never a pass.
	log[0].RuleVersion = 9
	uassert.ErrorContains(t, errorOf(Replay(log[:1], lookup)), "unknown rule version 9")
}

func errorOf(ms []Mismatch) error {
	if len(ms) == 0 {
		return nil
	}
	return mismatchErr{ms[0]}
}

type mismatchErr struct{ m Mismatch }

func (e mismatchErr) Error() string { return e.m.String() }

// Each record is checked against the rule version it claims.
func TestReplayPerVersion(t *testing.T) {
	v1 := mustParse(t, v1Text)
	v2 := mustParse(t, v2Text)
	lookup := func(v int) (RuleSet, bool) {
		switch v {
		case 1:
			return v1, true
		case 2:
			return v2, true
		}
		return RuleSet{}, false
	}
	log := []ActionRecord{
		{Seq: 1, Actor: alice, Kind: "quest", Nonce: "q1", Height: 1, RuleVersion: 1, Points: 50},
		{Seq: 2, Actor: alice, Kind: "quest", Nonce: "q2", Height: 30, RuleVersion: 2, Points: 40},
	}
	uassert.Equal(t, 0, len(Replay(log, lookup)))
	log[1].Points = 50 // scored under the old rules after activation
	uassert.Equal(t, 1, len(Replay(log, lookup)))
}

func TestTotalsSorted(t *testing.T) {
	log := []ActionRecord{
		rec(1, bob, "quest", "q1", 1, 50),
		rec(2, alice, "checkin", "", 2, 10),
		rec(3, bob, "checkin", "", 3, 10),
	}
	got := Totals(log)
	urequire.Equal(t, 2, len(got))
	first, second := alice, bob
	if bob.String() < alice.String() {
		first, second = bob, alice
	}
	uassert.Equal(t, first, got[0].Actor)
	uassert.Equal(t, second, got[1].Actor)
	want := map[address]int64{alice: 10, bob: 60}
	uassert.Equal(t, want[got[0].Actor], got[0].Points)
	uassert.Equal(t, want[got[1].Actor], got[1].Points)
	uassert.True(t, EqualScores(got, Totals(log)))
}

// T-R-6: Diff(v1, v2) is exactly ["quest.points 50 -> 40"].
func TestDiff(t *testing.T) {
	d := Diff(mustParse(t, v1Text), mustParse(t, v2Text))
	urequire.Equal(t, 1, len(d))
	uassert.Equal(t, "quest.points 50 -> 40", d[0])

	d = Diff(mustParse(t, v1Text), mustParse(t, "checkin=10/cd50; dance=5; quest=50; cap=800"))
	uassert.Equal(t, "checkin.cooldown 100 -> 50|dance added|quest.unique true -> false|cap 1000 -> 800", join(d))
	uassert.Equal(t, 0, len(Diff(mustParse(t, v1Text), mustParse(t, v1Text))))
}

func TestCopyIsDeep(t *testing.T) {
	rs := mustParse(t, v1Text)
	c := rs.Copy()
	c.Actions[0].Points = 999
	uassert.Equal(t, int64(10), rs.Actions[0].Points)
}

func join(s []string) string {
	out := ""
	for i, x := range s {
		if i > 0 {
			out += "|"
		}
		out += x
	}
	return out
}

// A Tally must give exactly Score's answer for every action, whatever came before.
func TestTallyMatchesScore(t *testing.T) {
	rs, err := Parse("checkin=10/cd5; quest=50/unique; tip=3; cap=200")
	if err != nil {
		t.Fatal(err)
	}
	rs.Version = 1
	actors := []address{"g1aaa", "g1bbb", "g1ccc"}
	kinds := []string{"checkin", "quest", "tip", "nope"}
	nonces := []string{"q1", "q2", "q1", "q3"}
	var log []ActionRecord
	tally := NewTally()
	for i := 0; i < 300; i++ {
		a := ActionRecord{Seq: int64(i + 1), Actor: actors[(i*7)%3], Kind: kinds[(i*5)%4], Nonce: nonces[(i*3)%4],
			Height: int64(1 + i/2), RuleVersion: 1}
		want, werr := Score(rs, log, a)
		got, gerr := tally.Score(rs, a)
		if want != got || (werr == nil) != (gerr == nil) || (werr != nil && werr.Error() != gerr.Error()) {
			t.Fatalf("action %d: Score %d %v, Tally %d %v", i, want, werr, got, gerr)
		}
		if werr == nil {
			a.Points = want
			if i%11 == 0 {
				a.Points = want + 1 // a wrong record: both must judge later ones against the log as written
			}
			log = append(log, a)
			tally.Add(a)
		}
	}
	if tally.Len() != int64(len(log)) {
		t.Fatalf("len %d, want %d", tally.Len(), len(log))
	}
	if !EqualScores(tally.Totals(), Totals(log)) {
		t.Fatalf("totals differ: %v vs %v", tally.Totals(), Totals(log))
	}
}

// A fork sees its parent's records, and its own additions don't leak back.
func TestTallyFork(t *testing.T) {
	rs, _ := Parse("quest=50/unique")
	base := NewTally()
	base.Add(ActionRecord{Actor: "g1aaa", Kind: "quest", Nonce: "q7", Height: 1, Points: 50})
	f := base.Fork()
	if _, err := f.Score(rs, ActionRecord{Actor: "g1aaa", Kind: "quest", Nonce: "q7", Height: 2}); err != ErrDuplicateNonce {
		t.Fatalf("fork should see the parent's nonce, got %v", err)
	}
	f.Add(ActionRecord{Actor: "g1aaa", Kind: "quest", Nonce: "q8", Height: 2, Points: 50})
	if f.Earned("g1aaa") != 100 || base.Earned("g1aaa") != 50 {
		t.Fatalf("earned: fork %d (want 100), base %d (want 50)", f.Earned("g1aaa"), base.Earned("g1aaa"))
	}
	if _, err := base.Score(rs, ActionRecord{Actor: "g1aaa", Kind: "quest", Nonce: "q8", Height: 3}); err != nil {
		t.Fatalf("the fork's nonce leaked into the base: %v", err)
	}
}
