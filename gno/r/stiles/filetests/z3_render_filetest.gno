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
// As listed under rules v1.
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
// The production ledger, read through the realm's own getter and replayed against the published rules. Not recorded yet. Replay it for free with `AuditLive`, or save the result on the record with [RecordLiveAudit](/r/stilesdev/stiles$help&func=RecordLiveAudit&path=gno.land%2Fr%2Fdemo%2Ftavernpoints%2Fv1) (anyone, costs gas).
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
// | 12 | 123 | SUCCESSOR | gno.land/r/demo/tavernpoints/v2 | `95b83e…f9b4` |
// | 11 | 123 | SUITE_FAIL | FAIL 2/3 | `387da5…91e7` |
// | 10 | 123 | FINDING | fnd-3 RULES-REPRODUCE High run-3 69f488…fbca | `d9f211…8a2b` |
// | 9 | 123 | RUN | run-3 VIOLATION 69f488…fbca | `967fc3…eda6` |
// | 8 | 123 | FINDING | fnd-2 INV-2 Critical run-2 bb775d…bfec | `8b3f2a…92d4` |
// | 7 | 123 | FINDING | fnd-1 INV-4 High run-2 bb775d…bfec | `9f1772…e4b8` |
// | 6 | 123 | RUN | run-2 VIOLATION bb775d…bfec | `612d99…288b` |
// | 5 | 123 | RUN | run-1 PASS c26c4d…f56f | `52f414…d34f` |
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
// As listed under rules v1.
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
// The production ledger, read through the realm's own getter and replayed against the published rules. Not recorded yet. Replay it for free with `AuditLive`, or save the result on the record with [RecordLiveAudit](/r/stilesdev/stiles$help&func=RecordLiveAudit&path=gno.land%2Fr%2Fdemo%2Ftavernpoints%2Fv2) (anyone, costs gas).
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
// | 7 | 123 | RULES_PROPOSED | v2\: quest.points 50 -\> 40 | `cd0663…44ea` |
// | 6 | 123 | SUITE_PASS | PASS 3/3 runs run-4,run-5,run-6 evidence 9944ba…8b69 | `8f7750…132d` |
// | 5 | 123 | RUN | run-6 PASS ed8a0d…3925 | `252cde…19f6` |
// | 4 | 123 | RUN | run-5 PASS 055e2b…5c43 | `56288d…af12` |
// | 3 | 123 | RUN | run-4 PASS f21fea…6024 | `ea932f…8c8c` |
// | 2 | 123 | SUCCESSOR | gno.land/r/demo/tavernpoints/v1 \(inherited 3 scenarios, 2 required\) | `e00793…1580` |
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
// | 3 | 3 | `attacker claim 100` | ok | **INV-4** | INV-4\: g1tzpstykqdqucv98s268vzs5wznazrerpmrv8l4\: claimed 0 \!= credits 100 |
// | 4 | 4 | `attacker claim 100` | ok | **INV-2,INV-4** | INV-2\: g1tzpstykqdqucv98s268vzs5wznazrerpmrv8l4\: credits 200 \> points 100; INV-4\: g1tzpstykqdqucv98s268vzs5wznazrerpmrv8l4\: claimed 0 \!= credits 200 |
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
// {"total":2,"from":0,"height":123,"realms":[{"path":"gno.land/r/demo/tavernpoints/v1","status":"SUPERSEDED","scope":"Replaced by gno.land/r/demo/tavernpoints/v2. Read the successor's status.","flags":["VIOLATION_HISTORY"],"rules":1,"suite":3,"suiteVersion":3,"findings":3,"high":3,"latestFinding":{"id":"fnd-3","invariant":"RULES-REPRODUCE","severity":"High","run":"run-3","ruleVersion":1,"scenario":"f7a7445970c0ef3a92ed7e05e5d3e7059e7bde5a6bf4144c6c6afaf5c195d3dd","confirmedAt":123},"recordCount":12,"runCount":3,"runs":[{"id":"run-3","verdict":"VIOLATION","ruleVersion":1,"suiteVersion":3,"height":123},{"id":"run-2","verdict":"VIOLATION","ruleVersion":1,"suiteVersion":3,"height":123},{"id":"run-1","verdict":"PASS","ruleVersion":1,"suiteVersion":3,"height":123}],"records":[{"seq":12,"height":123,"kind":"SUCCESSOR","ref":"gno.land/r/demo/tavernpoints/v2","hash":"95b83ee122d0d331028cca027980a447fc9ed6cdbf0986c04be73699aaf1f9b4","prevHash":"387da509e8f12ea0007e2ecacb6ae61c994786d99ba287abddfdbafb050e91e7","ruleVersion":1,"suiteVersion":3},{"seq":11,"height":123,"kind":"SUITE_FAIL","ref":"FAIL 2/3","hash":"387da509e8f12ea0007e2ecacb6ae61c994786d99ba287abddfdbafb050e91e7","prevHash":"d9f2111187d1223cf1a24ef0372d6a7d71c3387f290d4642c00549562f188a2b","ruleVersion":1,"suiteVersion":3},{"seq":10,"height":123,"kind":"FINDING","ref":"fnd-3 RULES-REPRODUCE High run-3 69f488e513abc45ed7e1ffa138a6a3ae131057ec300323ea5688905e03e2fbca","hash":"d9f2111187d1223cf1a24ef0372d6a7d71c3387f290d4642c00549562f188a2b","prevHash":"967fc3d78ff6647e3c58527c2ee38e57a432db614a2f3747bc56dd780682eda6","ruleVersion":1,"suiteVersion":3},{"seq":9,"height":123,"kind":"RUN","ref":"run-3 VIOLATION 69f488e513abc45ed7e1ffa138a6a3ae131057ec300323ea5688905e03e2fbca","hash":"967fc3d78ff6647e3c58527c2ee38e57a432db614a2f3747bc56dd780682eda6","prevHash":"8b3f2ac8f55a5ce0b2e30618e42294d58045a9a70fbf2ba15b51ff9f25d792d4","ruleVersion":1,"suiteVersion":3},{"seq":8,"height":123,"kind":"FINDING","ref":"fnd-2 INV-2 Critical run-2 bb775d0a1ef37283cbc7c63ec94e08677a48ff085e292f3376c40c3212a3bfec","hash":"8b3f2ac8f55a5ce0b2e30618e42294d58045a9a70fbf2ba15b51ff9f25d792d4","prevHash":"9f1772ae076609690cf84b418680eda08c4013b8754ca554923827cc62eae4b8","ruleVersion":1,"suiteVersion":3},{"seq":7,"height":123,"kind":"FINDING","ref":"fnd-1 INV-4 High run-2 bb775d0a1ef37283cbc7c63ec94e08677a48ff085e292f3376c40c3212a3bfec","hash":"9f1772ae076609690cf84b418680eda08c4013b8754ca554923827cc62eae4b8","prevHash":"612d99ad5e33ef0eba57a4cb6329d9b7c98caee1b7a974ee92fdf65e492e288b","ruleVersion":1,"suiteVersion":3},{"seq":6,"height":123,"kind":"RUN","ref":"run-2 VIOLATION bb775d0a1ef37283cbc7c63ec94e08677a48ff085e292f3376c40c3212a3bfec","hash":"612d99ad5e33ef0eba57a4cb6329d9b7c98caee1b7a974ee92fdf65e492e288b","prevHash":"52f4145a5d22b248e7f2b0bc042299d396be11bee4228e5f61ec96eae744d34f","ruleVersion":1,"suiteVersion":3},{"seq":5,"height":123,"kind":"RUN","ref":"run-1 PASS c26c4d5b452e1ab71142d0e244d8ff0e2203f9f786bd572b88815eb17c37f56f","hash":"52f4145a5d22b248e7f2b0bc042299d396be11bee4228e5f61ec96eae744d34f","prevHash":"97a44583a295e22f47f822a6abdcfaec156d78000199436644f60a7848f282c2","ruleVersion":1,"suiteVersion":3},{"seq":4,"height":123,"kind":"SUITE_ADD","ref":"f7a7445970c0ef3a92ed7e05e5d3e7059e7bde5a6bf4144c6c6afaf5c195d3dd","hash":"97a44583a295e22f47f822a6abdcfaec156d78000199436644f60a7848f282c2","prevHash":"5366281d6304821ffaa0aa6d81deb96bc18c06c00b47956b40e6ff1668df2cfa","ruleVersion":1,"suiteVersion":3},{"seq":3,"height":123,"kind":"SUITE_ADD","ref":"8bad5fbe9161ae19bc98a907a2b2ddfcf55b07a22882180ca035b746eba63a2b","hash":"5366281d6304821ffaa0aa6d81deb96bc18c06c00b47956b40e6ff1668df2cfa","prevHash":"4e1b8058d9ce5c272d36ea6a9106d1ec8519c5edae17bade2af6c129087d644f","ruleVersion":1,"suiteVersion":2}]},{"path":"gno.land/r/demo/tavernpoints/v2","status":"VERIFIED","scope":"Suite v1 (3 scenarios: demo) passed under rules v1 against declared engine gno.land/p/stilesdev/tavernpoints/v2 via declared harness gno.land/p/stilesdev/tavernpoints/v2/harness at block 123.","flags":["RULE_CHANGE_PENDING"],"rules":1,"suite":3,"suiteVersion":1,"findings":0,"high":0,"latestFinding":null,"recordCount":7,"runCount":3,"runs":[{"id":"run-6","verdict":"PASS","ruleVersion":1,"suiteVersion":1,"height":123},{"id":"run-5","verdict":"PASS","ruleVersion":1,"suiteVersion":1,"height":123},{"id":"run-4","verdict":"PASS","ruleVersion":1,"suiteVersion":1,"height":123}],"records":[{"seq":7,"height":123,"kind":"RULES_PROPOSED","ref":"v2: quest.points 50 -> 40","hash":"cd066324c0bf5d21524d6828c498e208082ff61aea1649cba9a57a0fc22c44ea","prevHash":"8f775020ab7901ddc085d5f0aa4d46cbe0085c3046f7e3d658f655b7cf0a132d","ruleVersion":2,"suiteVersion":1},{"seq":6,"height":123,"kind":"SUITE_PASS","ref":"PASS 3/3 runs run-4,run-5,run-6 evidence 9944bacf8454b6455811d261bd7056f3226ddb330e63f766702a82f1e0728b69","hash":"8f775020ab7901ddc085d5f0aa4d46cbe0085c3046f7e3d658f655b7cf0a132d","prevHash":"252cde3a31c58e484cd1f0a25a19a8becdde6d82879fd004b35cdd98e2d419f6","ruleVersion":1,"suiteVersion":1},{"seq":5,"height":123,"kind":"RUN","ref":"run-6 PASS ed8a0dd602b8f2b76a5ae0b6a7a15b3285327836a6b4b757c961d5a903a03925","hash":"252cde3a31c58e484cd1f0a25a19a8becdde6d82879fd004b35cdd98e2d419f6","prevHash":"56288d8f0888d080b6fddc18f8eca1134b30625958aec24416f90555bf17af12","ruleVersion":1,"suiteVersion":1},{"seq":4,"height":123,"kind":"RUN","ref":"run-5 PASS 055e2b0449fac08f6a3e026dea7a0aeef662db70be29841a618d4a1acd975c43","hash":"56288d8f0888d080b6fddc18f8eca1134b30625958aec24416f90555bf17af12","prevHash":"ea932f067e6af1a3e3d23692759df5afd78cecfb1363a74b5760ac6627938c8c","ruleVersion":1,"suiteVersion":1},{"seq":3,"height":123,"kind":"RUN","ref":"run-4 PASS f21fea139dbefb0526ce254e09cf0a92a086ffc193a94ffa3b50090c9a796024","hash":"ea932f067e6af1a3e3d23692759df5afd78cecfb1363a74b5760ac6627938c8c","prevHash":"e00793154b2288d467802139e2b0cf8899061386482943e0875c13186f961580","ruleVersion":1,"suiteVersion":1},{"seq":2,"height":123,"kind":"SUCCESSOR","ref":"gno.land/r/demo/tavernpoints/v1 (inherited 3 scenarios, 2 required)","hash":"e00793154b2288d467802139e2b0cf8899061386482943e0875c13186f961580","prevHash":"61d2cc37345586f28facb5a2ee31467c6ba54bdf40da32bea0fca23de364f1e7","ruleVersion":1,"suiteVersion":1},{"seq":1,"height":123,"kind":"REGISTERED","ref":"gno.land/p/stilesdev/tavernpoints/v2","hash":"61d2cc37345586f28facb5a2ee31467c6ba54bdf40da32bea0fca23de364f1e7","prevHash":"","ruleVersion":1,"suiteVersion":0}]}]}
// {"path":"gno.land/r/demo/tavernpoints/v2","status":"VERIFIED","scope":"Suite v1 (3 scenarios: demo) passed under rules v1 against declared engine gno.land/p/stilesdev/tavernpoints/v2 via declared harness gno.land/p/stilesdev/tavernpoints/v2/harness at block 123.","flags":["RULE_CHANGE_PENDING"],"height":123,"engine":"gno.land/p/stilesdev/tavernpoints/v2","harness":"gno.land/p/stilesdev/tavernpoints/v2/harness","admin":"g1v9jx66twta047h6lta047h6lta047h6l8xuxz4","adminActed":true,"registeredAt":123,"minDelay":20,"prev":"gno.land/r/demo/tavernpoints/v1","claimsPrev":"gno.land/r/demo/tavernpoints/v1","next":"","activeVersion":1,"rules":"checkin=10/cd100; quest=50/unique; cap=1000","versions":[{"version":1,"text":"checkin=10/cd100; quest=50/unique; cap=1000","proposedAt":123,"activateAt":123,"state":"active"},{"version":2,"text":"checkin=10/cd100; quest=40/unique; cap=1000","proposedAt":123,"activateAt":143,"state":"pending"}],"versionCount":2,"pending":{"version":2,"activateAt":143,"diff":["quest.points 50 -> 40"]},"suiteVersion":1,"suite":[{"hash":"8bad5fbe9161ae19bc98a907a2b2ddfcf55b07a22882180ca035b746eba63a2b","class":"demo","text":"attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100","run":"run-4","verdict":"PASS"},{"hash":"f7a7445970c0ef3a92ed7e05e5d3e7059e7bde5a6bf4144c6c6afaf5c195d3dd","class":"demo","text":"attacker quest q1; attacker quest q1","run":"run-5","verdict":"PASS"},{"hash":"bd0f25cf66d56b48e43e099f3f5f36aa15bddf75540143dcba8858111c187c16","class":"demo","text":"alice checkin; wait 100; alice checkin; alice quest q1; alice claim 30","run":"run-6","verdict":"PASS"}],"lastPass":{"ruleVersion":1,"suiteVersion":1,"height":123},"findings":[],"findingCount":0,"high":0,"runCount":3,"runs":[{"id":"run-6","verdict":"PASS","ruleVersion":1,"suiteVersion":1,"height":123},{"id":"run-5","verdict":"PASS","ruleVersion":1,"suiteVersion":1,"height":123},{"id":"run-4","verdict":"PASS","ruleVersion":1,"suiteVersion":1,"height":123}],"recordCount":7,"records":[{"seq":7,"height":123,"kind":"RULES_PROPOSED","ref":"v2: quest.points 50 -> 40","hash":"cd066324c0bf5d21524d6828c498e208082ff61aea1649cba9a57a0fc22c44ea","prevHash":"8f775020ab7901ddc085d5f0aa4d46cbe0085c3046f7e3d658f655b7cf0a132d","ruleVersion":2,"suiteVersion":1},{"seq":6,"height":123,"kind":"SUITE_PASS","ref":"PASS 3/3 runs run-4,run-5,run-6 evidence 9944bacf8454b6455811d261bd7056f3226ddb330e63f766702a82f1e0728b69","hash":"8f775020ab7901ddc085d5f0aa4d46cbe0085c3046f7e3d658f655b7cf0a132d","prevHash":"252cde3a31c58e484cd1f0a25a19a8becdde6d82879fd004b35cdd98e2d419f6","ruleVersion":1,"suiteVersion":1},{"seq":5,"height":123,"kind":"RUN","ref":"run-6 PASS ed8a0dd602b8f2b76a5ae0b6a7a15b3285327836a6b4b757c961d5a903a03925","hash":"252cde3a31c58e484cd1f0a25a19a8becdde6d82879fd004b35cdd98e2d419f6","prevHash":"56288d8f0888d080b6fddc18f8eca1134b30625958aec24416f90555bf17af12","ruleVersion":1,"suiteVersion":1},{"seq":4,"height":123,"kind":"RUN","ref":"run-5 PASS 055e2b0449fac08f6a3e026dea7a0aeef662db70be29841a618d4a1acd975c43","hash":"56288d8f0888d080b6fddc18f8eca1134b30625958aec24416f90555bf17af12","prevHash":"ea932f067e6af1a3e3d23692759df5afd78cecfb1363a74b5760ac6627938c8c","ruleVersion":1,"suiteVersion":1},{"seq":3,"height":123,"kind":"RUN","ref":"run-4 PASS f21fea139dbefb0526ce254e09cf0a92a086ffc193a94ffa3b50090c9a796024","hash":"ea932f067e6af1a3e3d23692759df5afd78cecfb1363a74b5760ac6627938c8c","prevHash":"e00793154b2288d467802139e2b0cf8899061386482943e0875c13186f961580","ruleVersion":1,"suiteVersion":1},{"seq":2,"height":123,"kind":"SUCCESSOR","ref":"gno.land/r/demo/tavernpoints/v1 (inherited 3 scenarios, 2 required)","hash":"e00793154b2288d467802139e2b0cf8899061386482943e0875c13186f961580","prevHash":"61d2cc37345586f28facb5a2ee31467c6ba54bdf40da32bea0fca23de364f1e7","ruleVersion":1,"suiteVersion":1},{"seq":1,"height":123,"kind":"REGISTERED","ref":"gno.land/p/stilesdev/tavernpoints/v2","hash":"61d2cc37345586f28facb5a2ee31467c6ba54bdf40da32bea0fca23de364f1e7","prevHash":"","ruleVersion":1,"suiteVersion":0}],"audit":null,"verifiedSince":123}
// {"id":"run-2","realm":"gno.land/r/demo/tavernpoints/v1","engine":"gno.land/p/stilesdev/tavernpoints/v1","harness":"gno.land/p/stilesdev/tavernpoints/v1/harness","scenario":"attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100","scenarioHash":"8bad5fbe9161ae19bc98a907a2b2ddfcf55b07a22882180ca035b746eba63a2b","ruleVersion":1,"activeVersion":1,"suiteVersion":3,"verdict":"VIOLATION","firstFailStep":2,"invariant":"INV-4","severity":"High","failed":"INV-4,INV-2","runner":"g1v9jx66twta047h6lta047h6lta047h6l8xuxz4","height":123,"evidenceHash":"bb775d0a1ef37283cbc7c63ec94e08677a48ff085e292f3376c40c3212a3bfec","trace":"realm gno.land/r/demo/tavernpoints/v1\nengine gno.land/p/stilesdev/tavernpoints/v1\nharness gno.land/p/stilesdev/tavernpoints/v1/harness\nrules v1 checkin=10/cd100; quest=50/unique; cap=1000\nscenario attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100\nstep 1 h=1 attacker quest q1 -> ok\nstep 2 h=2 attacker quest q2 -> ok\nstep 3 h=3 attacker claim 100 -> ok | FAIL INV-4 | INV-4: g1tzpstykqdqucv98s268vzs5wznazrerpmrv8l4: claimed 0 != credits 100\nstep 4 h=4 attacker claim 100 -> ok | FAIL INV-2,INV-4 | INV-2: g1tzpstykqdqucv98s268vzs5wznazrerpmrv8l4: credits 200 > points 100; INV-4: g1tzpstykqdqucv98s268vzs5wznazrerpmrv8l4: claimed 0 != credits 200\nverdict VIOLATION at step 3; failed INV-4,INV-2; severity High"}
