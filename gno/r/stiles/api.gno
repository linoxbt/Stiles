package stiles

import (
	"chain/runtime"
	"strconv"
	"strings"

	"gno.land/p/stilesdev/stiles/rules"
	"gno.land/p/stilesdev/stiles/spec"
)

// JSON reads for front ends: one free qeval per page. Hand-built, since the
// stdlib has no encoder; every string goes through jsonString.

// RealmsJSON lists registered realms: [{path,status,rules,suite,findings}].
func RealmsJSON() string {
	var items []string
	realms.Iterate("", "", func(path string, v any) bool {
		r := v.(*Realm)
		items = append(items, obj(
			"path", jsonString(path),
			"status", jsonString(computeStatus(r)),
			"rules", strconv.Itoa(activeVersion(r)),
			"suite", strconv.Itoa(len(r.Suite)),
			"findings", strconv.Itoa(len(r.findings)),
		))
		return false
	})
	return "[" + strings.Join(items, ",") + "]"
}

// SummaryJSON is everything a realm page shows, as one JSON object.
// For an unregistered path it is {"path":...,"status":"UNREGISTERED","scope":...}.
func SummaryJSON(path string) string {
	r, ok := getRealm(path)
	if !ok {
		return obj("path", jsonString(path), "status", jsonString(StatusUnregistered), "scope", jsonString(ScopeSentence(path)))
	}
	h := runtime.ChainHeight()
	rv := activeVersion(r)

	var versions []string
	for i, v := range r.Versions {
		state := "superseded"
		switch {
		case v.Cancelled:
			state = "cancelled"
		case i+1 == rv:
			state = "active"
		case v.ActivateAt > h:
			state = "pending"
		}
		versions = append(versions, obj("version", strconv.Itoa(i+1), "text", jsonString(v.RuleSet.Encode()),
			"proposedAt", i64(v.ProposedAt), "activateAt", i64(v.ActivateAt), "state", jsonString(state)))
	}
	pending := "null"
	if pv, ok := pendingVersion(r); ok {
		pending = obj("version", strconv.Itoa(pv), "activateAt", i64(r.Versions[pv-1].ActivateAt),
			"diff", strArray(rules.Diff(r.Versions[rv-1].RuleSet, r.Versions[pv-1].RuleSet)))
	}

	var suite []string
	for _, e := range r.Suite {
		run, verdict := "null", "null"
		if rr, ok := runFor(r, e.Hash, rv); ok {
			run, verdict = jsonString(rr.ID), jsonString(rr.Verdict)
		}
		suite = append(suite, obj("hash", jsonString(e.Hash), "class", jsonString(e.Class), "text", jsonString(e.Text),
			"run", run, "verdict", verdict))
	}

	var findings []string
	for _, line := range r.findings {
		f := decodeFinding(path, line)
		findings = append(findings, obj("id", jsonString(f.ID), "invariant", jsonString(f.Invariant),
			"severity", jsonString(f.Severity.String()), "run", jsonString(f.RunID), "ruleVersion", strconv.Itoa(f.RuleVersion),
			"scenario", jsonString(f.Scenario)))
	}

	var runs []string
	for _, id := range RecentRuns(path, 10) {
		run, _ := getRun(id)
		runs = append(runs, obj("id", jsonString(run.ID), "verdict", jsonString(run.Verdict),
			"ruleVersion", strconv.Itoa(run.RuleVersion), "suiteVersion", strconv.Itoa(run.SuiteVersion), "height", i64(run.Height)))
	}

	var records []string
	for i := len(r.records) - 1; i >= 0 && i >= len(r.records)-20; i-- {
		rec := decodeRecord(path, r.records[i])
		records = append(records, obj("seq", i64(rec.Seq), "height", i64(rec.Height), "kind", jsonString(rec.Kind),
			"ref", jsonString(rec.Ref), "hash", jsonString(rec.Hash), "prevHash", jsonString(rec.PrevHash),
			"ruleVersion", strconv.Itoa(rec.RuleVersion), "suiteVersion", strconv.Itoa(rec.SuiteVersion)))
	}

	var promises []string
	_ = safeCall(func() {
		hs := r.factory()
		hs.Reset(r.Versions[rv-1].RuleSet.Copy())
		for _, inv := range hs.Invariants() {
			promises = append(promises, obj("id", jsonString(inv.ID), "severity", jsonString(inv.Severity.String()),
				"desc", jsonString(inv.Desc)))
		}
	})
	promises = append(promises, obj("id", jsonString(InvRulesReproduce), "severity", jsonString(spec.High.String()),
		"desc", jsonString("Every score can be recomputed from the published rules")))

	lastPass := "null"
	if r.LastPass != nil {
		lastPass = obj("ruleVersion", strconv.Itoa(r.LastPass.RuleVersion), "suiteVersion", strconv.Itoa(r.LastPass.SuiteVersion),
			"height", i64(r.LastPass.Height))
	}

	return obj(
		"path", jsonString(path),
		"status", jsonString(computeStatus(r)),
		"scope", jsonString(ScopeSentence(path)),
		"flags", strArray(computeFlags(r)),
		"height", i64(h),
		"engine", jsonString(r.Engine),
		"harness", jsonString(r.Harness),
		"admin", jsonString(r.Admin.String()),
		"registeredAt", i64(r.RegisteredAt),
		"minDelay", i64(r.MinDelay),
		"prev", jsonString(r.Prev),
		"next", jsonString(r.Next),
		"activeVersion", strconv.Itoa(rv),
		"rules", jsonString(r.Versions[rv-1].RuleSet.Encode()),
		"versions", "["+strings.Join(versions, ",")+"]",
		"pending", pending,
		"suiteVersion", strconv.Itoa(r.SuiteVersion),
		"suite", "["+strings.Join(suite, ",")+"]",
		"lastPass", lastPass,
		"promises", "["+strings.Join(promises, ",")+"]",
		"findings", "["+strings.Join(findings, ",")+"]",
		"runs", "["+strings.Join(runs, ",")+"]",
		"recordCount", strconv.Itoa(len(r.records)),
		"records", "["+strings.Join(records, ",")+"]",
		"audit", jsonString(AuditLive(path, 0, MaxAuditRecords)),
	)
}

// RunJSON is one run, with its trace text and scenario.
func RunJSON(id string) string {
	run, ok := getRun(id)
	if !ok {
		return "null"
	}
	r := mustRealm(run.Realm)
	canon, _ := scenarioOfRun(r, run.ID)
	return obj(
		"id", jsonString(run.ID),
		"realm", jsonString(run.Realm),
		"engine", jsonString(run.Engine),
		"harness", jsonString(run.Harness),
		"scenario", jsonString(canon),
		"scenarioHash", jsonString(run.Scenario),
		"ruleVersion", strconv.Itoa(run.RuleVersion),
		"activeVersion", strconv.Itoa(activeVersion(r)),
		"suiteVersion", strconv.Itoa(run.SuiteVersion),
		"verdict", jsonString(run.Verdict),
		"firstFailStep", strconv.Itoa(run.FirstFailStep),
		"invariant", jsonString(run.Invariant),
		"severity", jsonString(run.Severity.String()),
		"failed", jsonString(run.Failed),
		"runner", jsonString(run.Runner.String()),
		"height", i64(run.Height),
		"evidenceHash", jsonString(run.EvidenceHash),
		"trace", jsonString(run.Trace),
	)
}

// obj builds {"k":v,...} from alternating keys and already-encoded values.
func obj(kv ...string) string {
	parts := make([]string, 0, len(kv)/2)
	for i := 0; i+1 < len(kv); i += 2 {
		parts = append(parts, jsonString(kv[i])+":"+kv[i+1])
	}
	return "{" + strings.Join(parts, ",") + "}"
}

func strArray(items []string) string {
	out := make([]string, len(items))
	for i, s := range items {
		out[i] = jsonString(s)
	}
	return "[" + strings.Join(out, ",") + "]"
}

// jsonString quotes s as a JSON string.
func jsonString(s string) string {
	var b strings.Builder
	b.WriteString("\"")
	for _, c := range s {
		switch {
		case c == '"':
			b.WriteString("\\\"")
		case c == '\\':
			b.WriteString("\\\\")
		case c == '\n':
			b.WriteString("\\n")
		case c == '\t':
			b.WriteString("\\t")
		case c < 0x20:
			hex := strconv.FormatInt(int64(c), 16)
			for len(hex) < 4 {
				hex = "0" + hex
			}
			b.WriteString("\\u" + hex)
		default:
			b.WriteRune(c)
		}
	}
	b.WriteString("\"")
	return b.String()
}
