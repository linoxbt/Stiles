package stiles

import (
	"strconv"
	"strings"

	"gno.land/p/stilesdev/stiles/rules"
)

// MaxAuditRecords bounds one live audit: Replay is O(n^2) and must start at
// record 0, because cooldowns, nonces and caps depend on earlier records.
const MaxAuditRecords = 200

// AuditLive replays the production ledger, read through the getter the realm
// registered, against the rule version each record claims, and reports the
// records in [from, from+limit) whose points can't be reproduced. It writes
// nothing. It proves the ledger is consistent with the published rules; a
// dishonest getter can still lie about its own ledger.
func AuditLive(path string, from, limit int) string {
	r := mustRealm(path)
	if from < 0 {
		from = 0
	}
	if limit < 1 {
		limit = MaxAuditRecords
	}
	end := from + limit
	if end > MaxAuditRecords {
		end = MaxAuditRecords
	}
	log := r.ledger(0, end) // the target's own code, under its own authority
	copied := make([]rules.ActionRecord, len(log))
	copy(copied, log)
	var lines []string
	for _, m := range rules.Replay(copied, lookupVersion(r)) {
		if idx := int(m.Seq) - 1; idx >= from && idx < end {
			lines = append(lines, m.String())
		}
	}
	shown := end
	if len(copied) < shown {
		shown = len(copied)
	}
	head := "audited records " + strconv.Itoa(from+1) + "-" + strconv.Itoa(shown) + " of " + path + ": "
	if shown <= from {
		head = "audited 0 records of " + path + ": "
	}
	if len(lines) == 0 {
		return head + "no mismatches"
	}
	return head + plural(len(lines), "mismatch") + "\n" + strings.Join(lines, "\n")
}
