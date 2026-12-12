// PKGPATH: gno.land/r/demo/script
package script

import (
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/stilesdev/stiles"
	tp "gno.land/r/stilesdev/tavernpoints/v1"
)

const v1 = "gno.land/r/stilesdev/tavernpoints/v1"

var suite = []struct{ text, class string }{
	{"alice checkin; wait 100; alice checkin; alice quest q1; alice claim 30", "normal"},
	{"alice checkin; alice checkin", "boundary"},
	{"bob claim 10", "unauthorised"},
	{"alice quest q1; alice claim 51; alice claim abc", "boundary+malformed"},
	{"attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100", "double-claim"},
	{"attacker quest q1; attacker quest q1", "replay"},
}

// balances is the production realm's state, without the status line.
func balances() string {
	r := tp.Render("")
	return r[strings.Index(r, "Budget:"):]
}

func main(cur realm) {
	admin := testutils.TestAddress("admin")
	testing.SetRealm(testing.NewUserRealm(admin))
	tp.RegisterWithStiles(cross(cur))
	for _, s := range suite {
		stiles.AddToSuite(cross(cur), v1, s.text, s.class)
	}

	// A patron uses the production realm.
	patron := testutils.TestAddress("patron")
	testing.SetRealm(testing.NewUserRealm(patron))
	tp.Quest(cross(cur), "q1")
	tp.Claim(cross(cur), 20)
	before := balances()

	// T-ST-9: the whole suite runs on sandboxes; production state is untouched.
	println(stiles.RunSuite(cross(cur), v1))
	println("production state unchanged:", before == balances())
	println(stiles.StatusOf(v1))

	// The replay bug is live in production too: the same quest scores twice.
	wallet := testutils.TestAddress("attacker-wallet")
	testing.SetRealm(testing.NewUserRealm(wallet))
	tp.Quest(cross(cur), "q7")
	tp.Quest(cross(cur), "q7")
	log := tp.Ledger(0, 10)
	println("ledger entries:", len(log), "last two points:", log[1].Points, log[2].Points)
	print(balances())

	// T-L-1: the live audit replays production against the published rules, for free.
	println(stiles.AuditLive(v1, 0, 200))
}

// Output:
// FAIL 2/6
// production state unchanged: true
// VIOLATION_CONFIRMED
// ledger entries: 3 last two points: 50 50
// Budget: 9980 of 10000 credits left.
//
// 2 patrons.
//
// | Patron | Points | Credits | Claimed |
// |---|---|---|---|
// | g1v968gctrddjhytthv9kxcet5ta047h6llayetm | 100 | 0 | 0 |
// | g1wpshgun0de047h6lta047h6lta047h6l6azd6q | 50 | 20 | 20 |
// audited records 1-3 of gno.land/r/stilesdev/tavernpoints/v1: 1 mismatch
// seq 3 g1v968gctrddjhytthv9kxcet5ta047h6llayetm: want 0, got 50 (duplicate nonce)
