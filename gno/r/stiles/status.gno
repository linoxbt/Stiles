package stiles

import (
	"gno.land/p/stilesdev/stiles/spec"
)

// Primary statuses (spec Section 11). Exactly one applies at a time.
const (
	StatusUnregistered       = "UNREGISTERED"
	StatusRegistered         = "REGISTERED"
	StatusUntested           = "UNTESTED"
	StatusVerified           = "VERIFIED"
	StatusOutdated           = "OUTDATED"
	StatusViolationConfirmed = "VIOLATION_CONFIRMED"
	StatusSuperseded         = "SUPERSEDED"
)

// Flags, which ride alongside the primary status.
const (
	FlagRuleChangePending = "RULE_CHANGE_PENDING"
	FlagLowFindings       = "LOW_FINDINGS"
	FlagTierBReports      = "TIER_B_REPORTS"
	FlagViolationHistory  = "VIOLATION_HISTORY"
)

// computeStatus is a pure function of the realm's records. No function sets it.
func computeStatus(r *Realm) string {
	switch {
	case r == nil:
		return StatusUnregistered
	case r.Next != "":
		return StatusSuperseded
	case countFindings(r, spec.High, spec.Critical) > 0:
		return StatusViolationConfirmed
	case len(r.Suite) == 0:
		return StatusRegistered
	case r.LastPass == nil:
		return StatusUntested
	case r.LastPass.RuleVersion != activeVersion(r) || r.LastPass.SuiteVersion != r.SuiteVersion:
		return StatusOutdated
	default:
		return StatusVerified
	}
}

func computeFlags(r *Realm) []string {
	var out []string
	if r == nil {
		return out
	}
	if _, ok := pendingVersion(r); ok {
		out = append(out, FlagRuleChangePending)
	}
	if countFindings(r, spec.Low, spec.Medium) > 0 {
		out = append(out, FlagLowFindings)
	}
	if r.BundleCount > 0 {
		out = append(out, FlagTierBReports)
	}
	if r.Next != "" && countFindings(r, spec.High, spec.Critical) > 0 {
		out = append(out, FlagViolationHistory)
	}
	return out
}

// countFindings counts r's findings with severity in [min, max].
func countFindings(r *Realm, min, max spec.Severity) int {
	n := 0
	for _, line := range r.findings {
		if f := decodeFinding(r.Path, line); f.Severity >= min && f.Severity <= max {
			n++
		}
	}
	return n
}
