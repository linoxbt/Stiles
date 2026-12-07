package stiles

import (
	"strconv"
	"strings"

	"gno.land/p/nt/avl/v0"
)

const (
	MinDelayFloor = 10        // blocks
	MaxMinDelay   = 1_000_000 // blocks
	MaxSuite      = 10
	MaxClassLen   = 32
)

// Storage layout. Measured on gno.land: one avl insert stores about 2-3 KB,
// one string appended to a slice about 90 bytes. So the only tree maps realm
// paths to realms; each realm keeps its records, runs and findings as compact
// string lines in its own slices, and two global slices locate run and
// finding IDs.
var (
	realms  avl.Tree // path -> *Realm
	runLoc  []string // runLoc[n-1] = "path|index" for run-<n>
	findLoc []string // findLoc[n-1] = "path|index" for fnd-<n>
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

// locate resolves "run-<n>" / "fnd-<n>" through a location slice.
func locate(loc []string, prefix, id string) (*Realm, int, bool) {
	if !strings.HasPrefix(id, prefix) {
		return nil, 0, false
	}
	n, err := strconv.Atoi(id[len(prefix):])
	if err != nil || n < 1 || n > len(loc) {
		return nil, 0, false
	}
	l := loc[n-1]
	bar := strings.LastIndex(l, "|")
	idx, _ := strconv.Atoi(l[bar+1:])
	r, ok := getRealm(l[:bar])
	return r, idx, ok
}
