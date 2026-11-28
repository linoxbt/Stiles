package stiles

import (
	"strconv"
	"strings"

	"gno.land/p/stilesdev/stiles/rules"
	"gno.land/p/stilesdev/stiles/spec"
)

// The external interface: non-crossing, read-only, callable from other
// realms and through qeval.

// StatusOf returns the realm's primary status (UNREGISTERED if unknown).
func StatusOf(path string) string {
	r, _ := getRealm(path)
	return computeStatus(r)
}

// IsVerified is true only for VERIFIED.
func IsVerified(path string) bool { return StatusOf(path) == StatusVerified }

// Flags returns the status flags, e.g. RULE_CHANGE_PENDING.
func Flags(path string) []string {
	r, _ := getRealm(path)
	return computeFlags(r)
}

// ActiveRules returns a copy of the active rule set. Panics if unregistered.
func ActiveRules(path string) rules.RuleSet {
	r := mustRealm(path)
	return r.Versions[activeVersion(r)-1].RuleSet.Copy()
}

// ActiveVersion returns the active rule version number. Panics if unregistered.
func ActiveVersion(path string) int { return activeVersion(mustRealm(path)) }

// PendingRules returns the pending version and its activation height, or (0, 0).
func PendingRules(path string) (int, int64) {
	r := mustRealm(path)
	v, ok := pendingVersion(r)
	if !ok {
		return 0, 0
	}
	return v, r.Versions[v-1].ActivateAt
}

// RulesText returns the canonical text of rule version v.
func RulesText(path string, v int) string {
	r := mustRealm(path)
	if v < 1 || v > len(r.Versions) {
		fail(ErrRulesParse, "no version "+strconv.Itoa(v))
	}
	return r.Versions[v-1].RuleSet.Encode()
}

// OpenFindings counts findings at or above min. Findings never close.
func OpenFindings(path string, min spec.Severity) int {
	r, ok := getRealm(path)
	if !ok {
		return 0
	}
	return countFindings(r, min, spec.Critical)
}

// Latest returns the newest integrity record. Panics if unregistered.
func Latest(path string) Record {
	r := mustRealm(path)
	rec, _ := getRecord(path, r.RecordCount)
	return *rec
}

// RecordsText dumps records [from, from+limit) one per line, oldest first:
// seq|kind|ref|ruleVersion|suiteVersion|height|prevHash|hash.
// Anyone can recompute every hash from it with RecordHash's formula.
func RecordsText(path string, from, limit int) string {
	r := mustRealm(path)
	if from < 1 {
		from = 1
	}
	if limit < 1 || limit > 100 {
		limit = 100
	}
	lines := []string{}
	for seq := int64(from); seq <= r.RecordCount && seq < int64(from+limit); seq++ {
		rec, _ := getRecord(path, seq)
		lines = append(lines, strings.Join([]string{
			strconv.FormatInt(rec.Seq, 10), rec.Kind, rec.Ref,
			strconv.Itoa(rec.RuleVersion), strconv.Itoa(rec.SuiteVersion),
			strconv.FormatInt(rec.Height, 10), rec.PrevHash, rec.Hash,
		}, "|"))
	}
	return strings.Join(lines, "\n")
}

// SuiteText lists the suite, one "hash class canonical-text" line per scenario.
func SuiteText(path string) string {
	r := mustRealm(path)
	lines := []string{}
	for _, e := range r.Suite {
		text := ""
		if s, ok := getScenario(e.Hash); ok {
			text = s.Text
		}
		lines = append(lines, e.Hash+" "+e.Class+" "+text)
	}
	return strings.Join(lines, "\n")
}

// SuiteVersionOf returns the suite version.
func SuiteVersionOf(path string) int { return mustRealm(path).SuiteVersion }

// SuccessorOf and PredecessorOf return the links ("" if none).
func SuccessorOf(path string) string   { return mustRealm(path).Next }
func PredecessorOf(path string) string { return mustRealm(path).Prev }

// AdminOf returns the realm's admin address.
func AdminOf(path string) address { return mustRealm(path).Admin }
