// Package target is a toy production realm that registers itself with Stiles.
package target

import (
	"gno.land/p/stilesspike/harness"
	"gno.land/r/stilesspike/stiles"
)

var (
	ledger    = []int64{10, 20, 30}
	getterHit int // written by Ledger: proves the getter runs under target's authority
)

// RegisterWithStiles cross-calls Stiles with function-value arguments (A3).
func RegisterWithStiles(cur realm) {
	stiles.Register(cross(cur), harness.New, Ledger)
}

func Act(cur realm, n int64) { ledger = append(ledger, n) }

// Ledger is the realm-declared getter Stiles stores (A5).
func Ledger(from, limit int) []int64 {
	getterHit++
	if from >= len(ledger) {
		return nil
	}
	end := from + limit
	if end > len(ledger) {
		end = len(ledger)
	}
	out := make([]int64, end-from)
	copy(out, ledger[from:end])
	return out
}

func GetterHits() int { return getterHit }
