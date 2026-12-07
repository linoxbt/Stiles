package stiles

import (
	"strconv"
	"strings"
	"testing"

	"gno.land/p/nt/uassert/v0"
	"gno.land/p/nt/urequire/v0"
)

// fuzzRand is a small deterministic generator, so failures reproduce.
type fuzzRand struct{ s uint64 }

func (r *fuzzRand) n(max int) int {
	r.s = r.s*6364136223846793005 + 1442695040888963407
	return int((r.s >> 33) % uint64(max))
}

func (r *fuzzRand) scenario() string {
	actors := []string{"alice", "bob", "attacker"}
	steps := r.n(spec32()) + 1
	parts := make([]string, 0, steps)
	for i := 0; i < steps; i++ {
		a := actors[r.n(len(actors))]
		switch r.n(8) {
		case 0, 1:
			parts = append(parts, a+" quest q"+strconv.Itoa(r.n(4)))
		case 2:
			parts = append(parts, a+" checkin")
		case 3, 4:
			parts = append(parts, a+" claim "+strconv.Itoa(r.n(120)+1))
		case 5:
			parts = append(parts, "wait "+strconv.Itoa(r.n(150)+1))
		case 6:
			parts = append(parts, a+" claim abc")
		default:
			parts = append(parts, a+" dance")
		}
	}
	return strings.Join(parts, "; ")
}

func spec32() int { return 32 }

// T-ST-17: random scenarios against v1 and v2.
//   - Simulate never writes, and is deterministic.
//   - Run appends exactly one RUN record plus one per new finding, and its
//     stored trace equals Simulate's output.
//   - The record chain always verifies.
//   - The fixed v2 engine never breaks a promise.
func TestFuzzStilesState(cur realm, t *testing.T) {
	v1 := "gno.land/r/test/fuzz/v1"
	v2 := "gno.land/r/test/fuzz/v2"
	registerV1(cur, v1)
	registerV2(cur, v2, "")
	rnd := &fuzzRand{s: 42}
	violationsV1 := 0
	for i := 0; i < 300; i++ {
		text := rnd.scenario()
		for _, path := range []string{v1, v2} {
			recs, runCount := RecordCount(path), RunCount(path)
			sim := Simulate(path, text)
			uassert.Equal(t, sim, Simulate(path, text), "Simulate is deterministic")
			uassert.Equal(t, recs, RecordCount(path), "Simulate writes nothing")
			uassert.Equal(t, runCount, RunCount(path))
			if path == v2 {
				urequire.True(t, strings.HasSuffix(sim, "verdict PASS"), "v2 broke a promise:\n"+sim)
			}
			if i%10 != 0 {
				continue
			}
			findingsBefore := len(FindingIDs(path))
			id := Run(cross(cur), path, text)
			newFindings := len(FindingIDs(path)) - findingsBefore
			uassert.Equal(t, recs+1+newFindings, RecordCount(path), "Run appends exactly its records")
			uassert.Equal(t, sim, RunTrace(id), "stored trace equals Simulate")
			if path == v1 && strings.Contains(sim, "verdict VIOLATION") {
				violationsV1++
			}
		}
	}
	uassert.True(t, violationsV1 > 0, "random scenarios should find v1's bugs")
	for _, path := range []string{v1, v2} {
		prev := ""
		for _, line := range strings.Split(RecordsText(path, 1, 100), "\n") {
			rec := decodeRecord(path, line)
			uassert.Equal(t, prev, rec.PrevHash)
			uassert.Equal(t, RecordHash(rec.PrevHash, path, rec.Kind, rec.Ref, rec.RuleVersion, rec.SuiteVersion, rec.Height, rec.Seq), rec.Hash)
			prev = rec.Hash
		}
	}
}
