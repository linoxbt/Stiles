package stiles

import (
	"gno.land/p/nt/avl/v0"
)

const (
	MinDelayFloor = 10        // blocks
	MaxMinDelay   = 1_000_000 // blocks
	MaxSuite      = 10
	MaxClassLen   = 32
)

var (
	realms    avl.Tree // path -> *Realm
	scenarios avl.Tree // sha256hex(canonical text) -> *ScenarioRec
	findings  avl.Tree // findingID -> *Finding
	records   avl.Tree // path|seq (zero-padded) -> *Record
)

func getRealm(path string) (*Realm, bool) {
	v := realms.Get(path)
	if v == nil {
		return nil, false
	}
	return v.(*Realm), true
}

func mustRealm(path string) *Realm {
	r, ok := getRealm(path)
	if !ok {
		fail(ErrUnknownRealm, path)
	}
	return r
}

// mustAdmin checks that the transaction comes straight from r's admin
// (a user call, not another realm acting on the admin's behalf).
func mustAdmin(cur realm, r *Realm) {
	caller := cur.Previous()
	if !caller.IsUserCall() || caller.Address() != r.Admin {
		fail(ErrNotAdmin, "")
	}
}
