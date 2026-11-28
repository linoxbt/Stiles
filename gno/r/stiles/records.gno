package stiles

import (
	"chain/runtime"
	"crypto/sha256"
	"encoding/hex"
	"strconv"
	"strings"
)

// appendRecord adds one entry to r's hash-linked history.
func appendRecord(r *Realm, kind, ref string, ruleVersion int) *Record {
	rec := &Record{
		Seq:          r.RecordCount + 1,
		Realm:        r.Path,
		Kind:         kind,
		Ref:          strings.ReplaceAll(ref, "|", "/"),
		RuleVersion:  ruleVersion,
		SuiteVersion: r.SuiteVersion,
		Height:       runtime.ChainHeight(),
		PrevHash:     r.LastHash,
	}
	rec.Hash = RecordHash(rec.PrevHash, rec.Realm, rec.Kind, rec.Ref, rec.RuleVersion, rec.SuiteVersion, rec.Height, rec.Seq)
	records.Set(recordKey(r.Path, rec.Seq), rec)
	r.RecordCount = rec.Seq
	r.LastHash = rec.Hash
	return rec
}

// RecordHash is hex(sha256(PrevHash|Realm|Kind|Ref|RuleVersion|SuiteVersion|Height|Seq)).
// It lets an exported history be checked without historical node state.
func RecordHash(prevHash, realmPath, kind, ref string, ruleVersion, suiteVersion int, height, seq int64) string {
	s := prevHash + "|" + realmPath + "|" + kind + "|" + ref + "|" +
		strconv.Itoa(ruleVersion) + "|" + strconv.Itoa(suiteVersion) + "|" +
		strconv.FormatInt(height, 10) + "|" + strconv.FormatInt(seq, 10)
	sum := sha256.Sum256([]byte(s))
	return hex.EncodeToString(sum[:])
}

func recordKey(path string, seq int64) string {
	s := strconv.FormatInt(seq, 10)
	for len(s) < 12 {
		s = "0" + s
	}
	return path + "|" + s
}

func getRecord(path string, seq int64) (*Record, bool) {
	v := records.Get(recordKey(path, seq))
	if v == nil {
		return nil, false
	}
	return v.(*Record), true
}
