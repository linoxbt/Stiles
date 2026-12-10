// PKGPATH: gno.land/r/demo/tavernpoints/v1
package tavernpoints

import (
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/p/stilesdev/stiles/rules"
	h1 "gno.land/p/stilesdev/tavernpoints/v1/harness"
	h2 "gno.land/p/stilesdev/tavernpoints/v2/harness"
	"gno.land/r/stilesdev/stiles"
)

const (
	v1 = "gno.land/r/demo/tavernpoints/v1"
	v2 = "gno.land/r/demo/tavernpoints/v2"
)

func ledger(from, limit int) []rules.ActionRecord { return nil }

// The whole demo flow, then every Render page.
func main(cur realm) {
	admin := testutils.TestAddress("admin")
	ruleText := "checkin=10/cd100; quest=50/unique; cap=1000"
	stiles.Register(cross(cur), admin, "gno.land/p/stilesdev/tavernpoints/v1",
		"gno.land/p/stilesdev/tavernpoints/v1/harness", h1.New, ledger, ruleText, 20, "")
	testing.SetRealm(testing.NewUserRealm(admin))
	for _, s := range []string{
		"alice checkin; wait 100; alice checkin; alice quest q1; alice claim 30",
		"attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100",
		"attacker quest q1; attacker quest q1",
	} {
		stiles.AddToSuite(cross(cur), v1, s, "demo")
	}
	stiles.RunSuite(cross(cur), v1)

	testing.SetRealm(testing.NewCodeRealm(v2))
	stiles.Register(cross(cur), admin, "gno.land/p/stilesdev/tavernpoints/v2",
		"gno.land/p/stilesdev/tavernpoints/v2/harness", h2.New, ledger, ruleText, 20, v1)
	testing.SetRealm(testing.NewUserRealm(admin))
	stiles.ConfirmSuccessor(cross(cur), v1, v2)
	stiles.RunSuite(cross(cur), v2)
	testing.SetRealm(testing.NewUserRealm(admin))
	stiles.ProposeRules(cross(cur), v2, "checkin=10/cd100; quest=40/unique; cap=1000")

	println(stiles.Render(""))
	println("=====")
	println(stiles.Render("realm/" + v1))
	println("=====")
	println(stiles.Render("realm/" + v2))
	println("=====")
	println(stiles.Render("run/run-2"))
	println("=====")
	println(stiles.Render("finding/fnd-3"))
	println("=====")
	println(stiles.Render("verify/" + v2))
	println("=====")
	println(stiles.RealmsJSON(0, 50))
	println(stiles.SummaryJSON(v2))
	println(stiles.RunJSON("run-2"))
}

// Output:
// # Stiles
//
// Realms publish their rules and promises. Anyone can try to break them on-chain, and the chain records who was right. Stiles never says a realm is safe. It says what was tested, under which rules, and what happened.
//
// Check a realm: `/r/stilesdev/stiles:verify/<realm path>`, or call `stiles.IsVerified(path)` from your realm.
//
// ## Registered realms
//
// | Realm | Status | Rules | Suite | Findings |
// |---|---|---|---|---|
// | [gno.land/r/demo/tavernpoints/v1](/r/stilesdev/stiles:realm/gno.land/r/demo/tavernpoints/v1) | **SUPERSEDED** | v1 | 3 scenarios | 3 |
// | [gno.land/r/demo/tavernpoints/v2](/r/stilesdev/stiles:realm/gno.land/r/demo/tavernpoints/v2) | **VERIFIED** | v1 | 3 scenarios | 0 |
//
// =====
// # gno.land/r/demo/tavernpoints/v1
//
// **SUPERSEDED**: Replaced by gno.land/r/demo/tavernpoints/v2. Read the successor's status.
//
// > A successor replaced this version; its findings stay on the record. Stiles never says a realm is safe. It says what was tested, under which rules, and what happened.
//
// Flags: `VIOLATION_HISTORY`
//
// | Engine (declared) | Harness (declared) | Admin | Registered | Min rule delay |
// |---|---|---|---|---|
// | `gno.land/p/stilesdev/tavernpoints/v1` | `gno.land/p/stilesdev/tavernpoints/v1/harness` | `g1v9jx66twta047h6lta047h6lta047h6l8xuxz4` | block 123 | 20 blocks |
//
// The engine and harness paths are what the realm declared when it registered; Stiles runs the harness factory it was given and can't check which package that function came from.
//
// Successor: [gno.land/r/demo/tavernpoints/v2](/r/stilesdev/stiles:realm/gno.land/r/demo/tavernpoints/v2)
//
// ## Rules
//
// Active: **v1** `checkin=10/cd100; quest=50/unique; cap=1000`
//
// - checkin earns 10 points, at most once per 100 blocks
// - quest earns 50 points, once per nonce
// - at most 1000 points per patron
//
// | Version | Rules | Proposed | Activates | State |
// |---|---|---|---|---|
// | v1 | `checkin=10/cd100; quest=50/unique; cap=1000` | 123 | 123 | active |
//
// ## Promises
//
// The invariants the harness checks after every step, plus the built-in rules check.
//
// | ID | Severity | Promise |
// |---|---|---|
// | INV-1 | Critical | Credits paid out plus budget left always equal 10,000 |
// | INV-2 | Critical | Nobody holds more credits than points they earned |
// | INV-3 | Critical | The budget never goes negative |
// | INV-4 | High | Every claim is recorded |
// | RULES-REPRODUCE | High | Every score can be recomputed from the published rules |
//
// ## Suite v3
//
// | # | Class | Scenario | Under rules v1 |
// |---|---|---|---|
// | 1 | demo | `alice checkin; wait 100; alice checkin; alice quest q1; alice claim 30` | [run-1 PASS](/r/stilesdev/stiles:run/run-1) |
// | 2 | demo | `attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100` | [run-2 VIOLATION](/r/stilesdev/stiles:run/run-2) |
// | 3 | demo | `attacker quest q1; attacker quest q1` | [run-3 VIOLATION](/r/stilesdev/stiles:run/run-3) |
//
// [Run the suite](/r/stilesdev/stiles$help&func=RunSuite&path=gno.land%2Fr%2Fdemo%2Ftavernpoints%2Fv1) (anyone, costs gas)
//
// Try to break a promise: [run a scenario](/r/stilesdev/stiles$help&func=Run&path=gno.land%2Fr%2Fdemo%2Ftavernpoints%2Fv1), or preview it for free with `Simulate`.
//
// ## Live audit
//
// The production ledger, read through the realm's own getter and replayed against the published rules (read-only, free with `AuditLive`):
//
// ```
// audited 0 records of gno.land/r/demo/tavernpoints/v1: no mismatches
// ```
//
// ## Findings
//
// | Finding | Invariant | Severity | Run | Rules |
// |---|---|---|---|---|
// | [fnd-1](/r/stilesdev/stiles:finding/fnd-1) | INV-4 | High | [run-2](/r/stilesdev/stiles:run/run-2) | v1 |
// | [fnd-2](/r/stilesdev/stiles:finding/fnd-2) | INV-2 | Critical | [run-2](/r/stilesdev/stiles:run/run-2) | v1 |
// | [fnd-3](/r/stilesdev/stiles:finding/fnd-3) | RULES-REPRODUCE | High | [run-3](/r/stilesdev/stiles:run/run-3) | v1 |
//
// ## Recent runs
//
// | Run | Verdict | Rules | Suite | Block |
// |---|---|---|---|---|
// | [run-3](/r/stilesdev/stiles:run/run-3) | VIOLATION | v1 | v3 | 123 |
// | [run-2](/r/stilesdev/stiles:run/run-2) | VIOLATION | v1 | v3 | 123 |
// | [run-1](/r/stilesdev/stiles:run/run-1) | PASS | v1 | v3 | 123 |
//
// ## Timeline
//
// The newest records of the hash-linked history (12 records; export them all with `RecordsText(path, from, limit)`).
//
// | # | Block | Kind | Ref | Hash |
// |---|---|---|---|---|
// | 12 | 123 | SUCCESSOR | gno.land/r/demo/tavernpoints/v2 | `9eac66…d0f3` |
// | 11 | 123 | SUITE_FAIL | FAIL 2/3 | `1c0c7c…61fc` |
// | 10 | 123 | FINDING | fnd-3 RULES-REPRODUCE High | `02f03a…e284` |
// | 9 | 123 | RUN | run-3 VIOLATION | `115872…d808` |
// | 8 | 123 | FINDING | fnd-2 INV-2 Critical | `a71903…2f25` |
// | 7 | 123 | FINDING | fnd-1 INV-4 High | `fb5931…f9dc` |
// | 6 | 123 | RUN | run-2 VIOLATION | `7c67a2…27f3` |
// | 5 | 123 | RUN | run-1 PASS | `7cb4b9…c061` |
// | 4 | 123 | SUITE_ADD | f7a744…d3dd | `97a445…82c2` |
// | 3 | 123 | SUITE_ADD | 8bad5f…3a2b | `536628…2cfa` |
//
// ## Check it from your realm
//
// ```go
// import "gno.land/r/stilesdev/stiles"
//
// if !stiles.IsVerified("gno.land/r/demo/tavernpoints/v1") {
// 	panic("NOT_VERIFIED: " + stiles.StatusOf("gno.land/r/demo/tavernpoints/v1"))
// }
// ```
//
// Machine-readable: [verify page](/r/stilesdev/stiles:verify/gno.land/r/demo/tavernpoints/v1)
//
// =====
// # gno.land/r/demo/tavernpoints/v2
//
// **VERIFIED**: Suite v1 (3 scenarios: demo) passed under rules v1 against declared engine gno.land/p/stilesdev/tavernpoints/v2 via declared harness gno.land/p/stilesdev/tavernpoints/v2/harness at block 123.
//
// > Every suite scenario passed under the active rules, and no High or Critical finding exists. Stiles never says a realm is safe. It says what was tested, under which rules, and what happened.
//
// Flags: `RULE_CHANGE_PENDING`
//
// | Engine (declared) | Harness (declared) | Admin | Registered | Min rule delay |
// |---|---|---|---|---|
// | `gno.land/p/stilesdev/tavernpoints/v2` | `gno.land/p/stilesdev/tavernpoints/v2/harness` | `g1v9jx66twta047h6lta047h6lta047h6l8xuxz4` | block 123 | 20 blocks |
//
// The engine and harness paths are what the realm declared when it registered; Stiles runs the harness factory it was given and can't check which package that function came from.
//
// Predecessor: [gno.land/r/demo/tavernpoints/v1](/r/stilesdev/stiles:realm/gno.land/r/demo/tavernpoints/v1)
//
// ## Rules
//
// Active: **v1** `checkin=10/cd100; quest=50/unique; cap=1000`
//
// - checkin earns 10 points, at most once per 100 blocks
// - quest earns 50 points, once per nonce
// - at most 1000 points per patron
//
// **Pending: v2** activates at block 143 (in 20 blocks):
//
// - quest.points 50 -> 40
//
// | Version | Rules | Proposed | Activates | State |
// |---|---|---|---|---|
// | v1 | `checkin=10/cd100; quest=50/unique; cap=1000` | 123 | 123 | active |
// | v2 | `checkin=10/cd100; quest=40/unique; cap=1000` | 123 | 143 | pending |
//
// ## Promises
//
// The invariants the harness checks after every step, plus the built-in rules check.
//
// | ID | Severity | Promise |
// |---|---|---|
// | INV-1 | Critical | Credits paid out plus budget left always equal 10,000 |
// | INV-2 | Critical | Nobody holds more credits than points they earned |
// | INV-3 | Critical | The budget never goes negative |
// | INV-4 | High | Every claim is recorded |
// | RULES-REPRODUCE | High | Every score can be recomputed from the published rules |
//
// ## Suite v1
//
// | # | Class | Scenario | Under rules v1 |
// |---|---|---|---|
// | 1 | demo | `attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100` | [run-4 PASS](/r/stilesdev/stiles:run/run-4) |
// | 2 | demo | `attacker quest q1; attacker quest q1` | [run-5 PASS](/r/stilesdev/stiles:run/run-5) |
// | 3 | demo | `alice checkin; wait 100; alice checkin; alice quest q1; alice claim 30` | [run-6 PASS](/r/stilesdev/stiles:run/run-6) |
//
// [Run the suite](/r/stilesdev/stiles$help&func=RunSuite&path=gno.land%2Fr%2Fdemo%2Ftavernpoints%2Fv2) (anyone, costs gas)
//
// Try to break a promise: [run a scenario](/r/stilesdev/stiles$help&func=Run&path=gno.land%2Fr%2Fdemo%2Ftavernpoints%2Fv2), or preview it for free with `Simulate`.
//
// ## Live audit
//
// The production ledger, read through the realm's own getter and replayed against the published rules (read-only, free with `AuditLive`):
//
// ```
// audited 0 records of gno.land/r/demo/tavernpoints/v2: no mismatches
// ```
//
// ## Findings
//
// None confirmed.
//
// ## Recent runs
//
// | Run | Verdict | Rules | Suite | Block |
// |---|---|---|---|---|
// | [run-6](/r/stilesdev/stiles:run/run-6) | PASS | v1 | v1 | 123 |
// | [run-5](/r/stilesdev/stiles:run/run-5) | PASS | v1 | v1 | 123 |
// | [run-4](/r/stilesdev/stiles:run/run-4) | PASS | v1 | v1 | 123 |
//
// ## Timeline
//
// The newest records of the hash-linked history (7 records; export them all with `RecordsText(path, from, limit)`).
//
// | # | Block | Kind | Ref | Hash |
// |---|---|---|---|---|
// | 7 | 123 | RULES_PROPOSED | v2: quest.points 50 -\> 40 | `0f4754…620a` |
// | 6 | 123 | SUITE_PASS | PASS 3/3 | `c22807…e180` |
// | 5 | 123 | RUN | run-6 PASS | `a86ea1…e7d7` |
// | 4 | 123 | RUN | run-5 PASS | `9a3fed…8860` |
// | 3 | 123 | RUN | run-4 PASS | `45f720…76a7` |
// | 2 | 123 | SUCCESSOR | gno.land/r/demo/tavernpoints/v1 \(inherited 3 scenarios\) | `7c030d…0a10` |
// | 1 | 123 | REGISTERED | gno.land/p/stilesdev/tavernpoints/v2 | `61d2cc…f1e7` |
//
// ## Check it from your realm
//
// ```go
// import "gno.land/r/stilesdev/stiles"
//
// if !stiles.IsVerified("gno.land/r/demo/tavernpoints/v2") {
// 	panic("NOT_VERIFIED: " + stiles.StatusOf("gno.land/r/demo/tavernpoints/v2"))
// }
// ```
//
// Machine-readable: [verify page](/r/stilesdev/stiles:verify/gno.land/r/demo/tavernpoints/v2)
//
// =====
// # run-2: VIOLATION
//
// **INV-4** failed first, at step 3. Failed: INV-4,INV-2. Severity: **High**.
//
// | Realm | Engine | Harness | Rules | Suite | Block | Runner |
// |---|---|---|---|---|---|---|
// | [gno.land/r/demo/tavernpoints/v1](/r/stilesdev/stiles:realm/gno.land/r/demo/tavernpoints/v1) | `gno.land/p/stilesdev/tavernpoints/v1` | `gno.land/p/stilesdev/tavernpoints/v1/harness` | v1 | v3 | 123 | `g1v9jx66twta047h6lta047h6lta047h6l8xuxz4` |
//
// Scenario: `attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100`
//
// ## Trace
//
// The chain executed these steps inside the transaction, on a fresh sandbox of the engine.
//
// | Step | Height | Action | Result | Failed | Detail |
// |---|---|---|---|---|---|
// | 1 | 1 | `attacker quest q1` | ok |  |  |
// | 2 | 2 | `attacker quest q2` | ok |  |  |
// | 3 | 3 | `attacker claim 100` | ok | **INV-4** | INV-4: g1tzpstykqdqucv98s268vzs5wznazrerpmrv8l4: claimed 0 \!= credits 100 |
// | 4 | 4 | `attacker claim 100` | ok | **INV-2,INV-4** | INV-2: g1tzpstykqdqucv98s268vzs5wznazrerpmrv8l4: credits 200 \> points 100; INV-4: g1tzpstykqdqucv98s268vzs5wznazrerpmrv8l4: claimed 0 \!= credits 200 |
//
// Evidence hash: `bb775d0a1ef37283cbc7c63ec94e08677a48ff085e292f3376c40c3212a3bfec`
//
// ## Reproduce it yourself
//
// Free and read-only:
//
// ```
// gnokey query vm/qeval --remote <rpc> --data 'gno.land/r/stilesdev/stiles.Simulate("gno.land/r/demo/tavernpoints/v1", "attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100")'
// ```
//
// The output equals this run's stored trace while rules v1 are active.
//
// =====
// # fnd-3: RULES-REPRODUCE broken
//
// **High**, confirmed on-chain at block 123 by [run-3](/r/stilesdev/stiles:run/run-3). Findings are permanent: the engine is immutable.
//
// | Realm | Engine | Rules | Scenario |
// |---|---|---|---|
// | [gno.land/r/demo/tavernpoints/v1](/r/stilesdev/stiles:realm/gno.land/r/demo/tavernpoints/v1) | `gno.land/p/stilesdev/tavernpoints/v1` | v1 | `attacker quest q1; attacker quest q1` |
//
// Fixed in a successor? Read [gno.land/r/demo/tavernpoints/v2](/r/stilesdev/stiles:realm/gno.land/r/demo/tavernpoints/v2).
//
// =====
// ```
// path: gno.land/r/demo/tavernpoints/v2
// status: VERIFIED
// verified: true
// flags: RULE_CHANGE_PENDING
// active_rules: v1
// suite_version: 1
// suite_size: 3
// open_high_findings: 0
// open_findings: 0
// last_pass_height: 123
// engine_declared: gno.land/p/stilesdev/tavernpoints/v2
// harness_declared: gno.land/p/stilesdev/tavernpoints/v2/harness
// successor:
// scope: Suite v1 (3 scenarios: demo) passed under rules v1 against declared engine gno.land/p/stilesdev/tavernpoints/v2 via declared harness gno.land/p/stilesdev/tavernpoints/v2/harness at block 123.
// ```
//
// =====
// {"total":2,"from":0,"realms":[{"path":"gno.land/r/demo/tavernpoints/v1","status":"SUPERSEDED","scope":"Replaced by gno.land/r/demo/tavernpoints/v2. Read the successor's status.","flags":["VIOLATION_HISTORY"],"rules":1,"suite":3,"suiteVersion":3,"findings":3,"high":3,"latestFinding":{"id":"fnd-3","invariant":"RULES-REPRODUCE","severity":"High","run":"run-3","ruleVersion":1,"scenario":"f7a7445970c0ef3a92ed7e05e5d3e7059e7bde5a6bf4144c6c6afaf5c195d3dd","confirmedAt":123},"recordCount":12,"runCount":3,"runs":[{"id":"run-3","verdict":"VIOLATION","ruleVersion":1,"suiteVersion":3,"height":123},{"id":"run-2","verdict":"VIOLATION","ruleVersion":1,"suiteVersion":3,"height":123},{"id":"run-1","verdict":"PASS","ruleVersion":1,"suiteVersion":3,"height":123}],"records":[{"seq":12,"height":123,"kind":"SUCCESSOR","ref":"gno.land/r/demo/tavernpoints/v2","hash":"9eac6645c0e3b53035087c78680d06150dec9614ced571ba86357059e89bd0f3","prevHash":"1c0c7c013e37eb1ca64e31f4e8c8e37341d4b107e8038d6547b979a14abe61fc","ruleVersion":1,"suiteVersion":3},{"seq":11,"height":123,"kind":"SUITE_FAIL","ref":"FAIL 2/3","hash":"1c0c7c013e37eb1ca64e31f4e8c8e37341d4b107e8038d6547b979a14abe61fc","prevHash":"02f03a7d1560162fa0be79b9326d1f84c5e761c0b5b24b389b869c932f13e284","ruleVersion":1,"suiteVersion":3},{"seq":10,"height":123,"kind":"FINDING","ref":"fnd-3 RULES-REPRODUCE High","hash":"02f03a7d1560162fa0be79b9326d1f84c5e761c0b5b24b389b869c932f13e284","prevHash":"1158729a01ac03909ab2fd9b29382cdd8bdda8040ce744a32f85dd2abcccd808","ruleVersion":1,"suiteVersion":3},{"seq":9,"height":123,"kind":"RUN","ref":"run-3 VIOLATION","hash":"1158729a01ac03909ab2fd9b29382cdd8bdda8040ce744a32f85dd2abcccd808","prevHash":"a719035a80eadee551333fa28281c0e1fcac3aa10905f1ef1db1f970a1792f25","ruleVersion":1,"suiteVersion":3},{"seq":8,"height":123,"kind":"FINDING","ref":"fnd-2 INV-2 Critical","hash":"a719035a80eadee551333fa28281c0e1fcac3aa10905f1ef1db1f970a1792f25","prevHash":"fb593182431ae63e278f55e0d0e7bf603fc4b8756e157b78c5fb5f4bdff5f9dc","ruleVersion":1,"suiteVersion":3},{"seq":7,"height":123,"kind":"FINDING","ref":"fnd-1 INV-4 High","hash":"fb593182431ae63e278f55e0d0e7bf603fc4b8756e157b78c5fb5f4bdff5f9dc","prevHash":"7c67a2f9f4208f2ed069c253667bc121809f962a19a70723e46e85d6687c27f3","ruleVersion":1,"suiteVersion":3},{"seq":6,"height":123,"kind":"RUN","ref":"run-2 VIOLATION","hash":"7c67a2f9f4208f2ed069c253667bc121809f962a19a70723e46e85d6687c27f3","prevHash":"7cb4b9c4bc3a3b6b8510ad39641d2595d2931c4cd62f8bd14863179e0cedc061","ruleVersion":1,"suiteVersion":3},{"seq":5,"height":123,"kind":"RUN","ref":"run-1 PASS","hash":"7cb4b9c4bc3a3b6b8510ad39641d2595d2931c4cd62f8bd14863179e0cedc061","prevHash":"97a44583a295e22f47f822a6abdcfaec156d78000199436644f60a7848f282c2","ruleVersion":1,"suiteVersion":3},{"seq":4,"height":123,"kind":"SUITE_ADD","ref":"f7a7445970c0ef3a92ed7e05e5d3e7059e7bde5a6bf4144c6c6afaf5c195d3dd","hash":"97a44583a295e22f47f822a6abdcfaec156d78000199436644f60a7848f282c2","prevHash":"5366281d6304821ffaa0aa6d81deb96bc18c06c00b47956b40e6ff1668df2cfa","ruleVersion":1,"suiteVersion":3},{"seq":3,"height":123,"kind":"SUITE_ADD","ref":"8bad5fbe9161ae19bc98a907a2b2ddfcf55b07a22882180ca035b746eba63a2b","hash":"5366281d6304821ffaa0aa6d81deb96bc18c06c00b47956b40e6ff1668df2cfa","prevHash":"4e1b8058d9ce5c272d36ea6a9106d1ec8519c5edae17bade2af6c129087d644f","ruleVersion":1,"suiteVersion":2}]},{"path":"gno.land/r/demo/tavernpoints/v2","status":"VERIFIED","scope":"Suite v1 (3 scenarios: demo) passed under rules v1 against declared engine gno.land/p/stilesdev/tavernpoints/v2 via declared harness gno.land/p/stilesdev/tavernpoints/v2/harness at block 123.","flags":["RULE_CHANGE_PENDING"],"rules":1,"suite":3,"suiteVersion":1,"findings":0,"high":0,"latestFinding":null,"recordCount":7,"runCount":3,"runs":[{"id":"run-6","verdict":"PASS","ruleVersion":1,"suiteVersion":1,"height":123},{"id":"run-5","verdict":"PASS","ruleVersion":1,"suiteVersion":1,"height":123},{"id":"run-4","verdict":"PASS","ruleVersion":1,"suiteVersion":1,"height":123}],"records":[{"seq":7,"height":123,"kind":"RULES_PROPOSED","ref":"v2: quest.points 50 -> 40","hash":"0f4754c3499366036a8bc23fcfb1f4044082e5ae4e57ccd3efb9a3ac16c7620a","prevHash":"c2280766634136b0e27619952b0504fcd2ea2c7718a0e736dd11e64c9799e180","ruleVersion":2,"suiteVersion":1},{"seq":6,"height":123,"kind":"SUITE_PASS","ref":"PASS 3/3","hash":"c2280766634136b0e27619952b0504fcd2ea2c7718a0e736dd11e64c9799e180","prevHash":"a86ea1683308679f2254b95f804f904f85b79bbd7b9582ffd5ab47830ad1e7d7","ruleVersion":1,"suiteVersion":1},{"seq":5,"height":123,"kind":"RUN","ref":"run-6 PASS","hash":"a86ea1683308679f2254b95f804f904f85b79bbd7b9582ffd5ab47830ad1e7d7","prevHash":"9a3fed71a98c74f0213e8d1412bcc80ca4eb5c13eb9a45ddc5ec039296548860","ruleVersion":1,"suiteVersion":1},{"seq":4,"height":123,"kind":"RUN","ref":"run-5 PASS","hash":"9a3fed71a98c74f0213e8d1412bcc80ca4eb5c13eb9a45ddc5ec039296548860","prevHash":"45f720e50c91b5ede1bca0043ce60ef50a0d0d67ea1951de7d863eae564276a7","ruleVersion":1,"suiteVersion":1},{"seq":3,"height":123,"kind":"RUN","ref":"run-4 PASS","hash":"45f720e50c91b5ede1bca0043ce60ef50a0d0d67ea1951de7d863eae564276a7","prevHash":"7c030d0c3f54d147912c0430fbd8e6295b928a473f116b53634b916beb930a10","ruleVersion":1,"suiteVersion":1},{"seq":2,"height":123,"kind":"SUCCESSOR","ref":"gno.land/r/demo/tavernpoints/v1 (inherited 3 scenarios)","hash":"7c030d0c3f54d147912c0430fbd8e6295b928a473f116b53634b916beb930a10","prevHash":"61d2cc37345586f28facb5a2ee31467c6ba54bdf40da32bea0fca23de364f1e7","ruleVersion":1,"suiteVersion":1},{"seq":1,"height":123,"kind":"REGISTERED","ref":"gno.land/p/stilesdev/tavernpoints/v2","hash":"61d2cc37345586f28facb5a2ee31467c6ba54bdf40da32bea0fca23de364f1e7","prevHash":"","ruleVersion":1,"suiteVersion":0}]}]}
// {"path":"gno.land/r/demo/tavernpoints/v2","status":"VERIFIED","scope":"Suite v1 (3 scenarios: demo) passed under rules v1 against declared engine gno.land/p/stilesdev/tavernpoints/v2 via declared harness gno.land/p/stilesdev/tavernpoints/v2/harness at block 123.","flags":["RULE_CHANGE_PENDING"],"height":123,"engine":"gno.land/p/stilesdev/tavernpoints/v2","harness":"gno.land/p/stilesdev/tavernpoints/v2/harness","admin":"g1v9jx66twta047h6lta047h6lta047h6l8xuxz4","adminActed":true,"registeredAt":123,"minDelay":20,"prev":"gno.land/r/demo/tavernpoints/v1","next":"","activeVersion":1,"rules":"checkin=10/cd100; quest=50/unique; cap=1000","versions":[{"version":1,"text":"checkin=10/cd100; quest=50/unique; cap=1000","proposedAt":123,"activateAt":123,"state":"active"},{"version":2,"text":"checkin=10/cd100; quest=40/unique; cap=1000","proposedAt":123,"activateAt":143,"state":"pending"}],"pending":{"version":2,"activateAt":143,"diff":["quest.points 50 -> 40"]},"suiteVersion":1,"suite":[{"hash":"8bad5fbe9161ae19bc98a907a2b2ddfcf55b07a22882180ca035b746eba63a2b","class":"demo","text":"attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100","run":"run-4","verdict":"PASS"},{"hash":"f7a7445970c0ef3a92ed7e05e5d3e7059e7bde5a6bf4144c6c6afaf5c195d3dd","class":"demo","text":"attacker quest q1; attacker quest q1","run":"run-5","verdict":"PASS"},{"hash":"bd0f25cf66d56b48e43e099f3f5f36aa15bddf75540143dcba8858111c187c16","class":"demo","text":"alice checkin; wait 100; alice checkin; alice quest q1; alice claim 30","run":"run-6","verdict":"PASS"}],"lastPass":{"ruleVersion":1,"suiteVersion":1,"height":123},"findings":[],"findingCount":0,"high":0,"runCount":3,"runs":[{"id":"run-6","verdict":"PASS","ruleVersion":1,"suiteVersion":1,"height":123},{"id":"run-5","verdict":"PASS","ruleVersion":1,"suiteVersion":1,"height":123},{"id":"run-4","verdict":"PASS","ruleVersion":1,"suiteVersion":1,"height":123}],"recordCount":7,"records":[{"seq":7,"height":123,"kind":"RULES_PROPOSED","ref":"v2: quest.points 50 -> 40","hash":"0f4754c3499366036a8bc23fcfb1f4044082e5ae4e57ccd3efb9a3ac16c7620a","prevHash":"c2280766634136b0e27619952b0504fcd2ea2c7718a0e736dd11e64c9799e180","ruleVersion":2,"suiteVersion":1},{"seq":6,"height":123,"kind":"SUITE_PASS","ref":"PASS 3/3","hash":"c2280766634136b0e27619952b0504fcd2ea2c7718a0e736dd11e64c9799e180","prevHash":"a86ea1683308679f2254b95f804f904f85b79bbd7b9582ffd5ab47830ad1e7d7","ruleVersion":1,"suiteVersion":1},{"seq":5,"height":123,"kind":"RUN","ref":"run-6 PASS","hash":"a86ea1683308679f2254b95f804f904f85b79bbd7b9582ffd5ab47830ad1e7d7","prevHash":"9a3fed71a98c74f0213e8d1412bcc80ca4eb5c13eb9a45ddc5ec039296548860","ruleVersion":1,"suiteVersion":1},{"seq":4,"height":123,"kind":"RUN","ref":"run-5 PASS","hash":"9a3fed71a98c74f0213e8d1412bcc80ca4eb5c13eb9a45ddc5ec039296548860","prevHash":"45f720e50c91b5ede1bca0043ce60ef50a0d0d67ea1951de7d863eae564276a7","ruleVersion":1,"suiteVersion":1},{"seq":3,"height":123,"kind":"RUN","ref":"run-4 PASS","hash":"45f720e50c91b5ede1bca0043ce60ef50a0d0d67ea1951de7d863eae564276a7","prevHash":"7c030d0c3f54d147912c0430fbd8e6295b928a473f116b53634b916beb930a10","ruleVersion":1,"suiteVersion":1},{"seq":2,"height":123,"kind":"SUCCESSOR","ref":"gno.land/r/demo/tavernpoints/v1 (inherited 3 scenarios)","hash":"7c030d0c3f54d147912c0430fbd8e6295b928a473f116b53634b916beb930a10","prevHash":"61d2cc37345586f28facb5a2ee31467c6ba54bdf40da32bea0fca23de364f1e7","ruleVersion":1,"suiteVersion":1},{"seq":1,"height":123,"kind":"REGISTERED","ref":"gno.land/p/stilesdev/tavernpoints/v2","hash":"61d2cc37345586f28facb5a2ee31467c6ba54bdf40da32bea0fca23de364f1e7","prevHash":"","ruleVersion":1,"suiteVersion":0}]}
// {"id":"run-2","realm":"gno.land/r/demo/tavernpoints/v1","engine":"gno.land/p/stilesdev/tavernpoints/v1","harness":"gno.land/p/stilesdev/tavernpoints/v1/harness","scenario":"attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100","scenarioHash":"8bad5fbe9161ae19bc98a907a2b2ddfcf55b07a22882180ca035b746eba63a2b","ruleVersion":1,"activeVersion":1,"suiteVersion":3,"verdict":"VIOLATION","firstFailStep":2,"invariant":"INV-4","severity":"High","failed":"INV-4,INV-2","runner":"g1v9jx66twta047h6lta047h6lta047h6l8xuxz4","height":123,"evidenceHash":"bb775d0a1ef37283cbc7c63ec94e08677a48ff085e292f3376c40c3212a3bfec","trace":"realm gno.land/r/demo/tavernpoints/v1\nengine gno.land/p/stilesdev/tavernpoints/v1\nharness gno.land/p/stilesdev/tavernpoints/v1/harness\nrules v1 checkin=10/cd100; quest=50/unique; cap=1000\nscenario attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100\nstep 1 h=1 attacker quest q1 -> ok\nstep 2 h=2 attacker quest q2 -> ok\nstep 3 h=3 attacker claim 100 -> ok | FAIL INV-4 | INV-4: g1tzpstykqdqucv98s268vzs5wznazrerpmrv8l4: claimed 0 != credits 100\nstep 4 h=4 attacker claim 100 -> ok | FAIL INV-2,INV-4 | INV-2: g1tzpstykqdqucv98s268vzs5wznazrerpmrv8l4: credits 200 > points 100; INV-4: g1tzpstykqdqucv98s268vzs5wznazrerpmrv8l4: claimed 0 != credits 200\nverdict VIOLATION at step 3; failed INV-4,INV-2; severity High"}
