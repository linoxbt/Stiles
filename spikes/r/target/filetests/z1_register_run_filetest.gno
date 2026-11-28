// PKGPATH: gno.land/r/stilesspike/main
package main

import (
	"gno.land/r/stilesspike/stiles"
	"gno.land/r/stilesspike/target"
)

const path = "gno.land/r/stilesspike/target"

func main(cur realm) {
	// A3: a realm's crossing function cross-calls Stiles with func-value args.
	target.RegisterWithStiles(cross(cur))

	// A1: the stored /p/ factory builds a fresh harness; the harness panic
	// at step 2 is recovered and the run continues; "bad" breaks the invariant.
	println(stiles.Run(cross(cur), path, "add 5; boom; add 3; bad 7; add 1"))
	println("runs stored:", stiles.RunCount())

	// A5: the stored realm-declared getter runs later, under target's authority
	// (it writes target's own counter).
	println(stiles.Audit(path, 0, 10))
	println("getter hits:", target.GetterHits())

	// Duplicate registration is refused. The panic crosses a realm boundary,
	// so recover() could not catch it here (V5): the whole transaction aborts.
	target.RegisterWithStiles(cross(cur))
}

// Output:
// 1 add ok hold
// 2 boom rejected(PANIC: boom from harness) hold
// 3 add ok hold
// 4 bad ok FAIL(INV-1 total != sum(log))
// 5 add ok FAIL(INV-1 total != sum(log))
// total=16
// runs stored: 1
// ledger: 10 20 30
// getter hits: 1

// Error:
// ERR_DUPLICATE
