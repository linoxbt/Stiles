// PKGPATH: gno.land/r/demo/eventsv1
package eventsv1

import (
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/p/stilesdev/stiles/rules"
	h1 "gno.land/p/stilesdev/tavernpoints/v1/harness"
	"gno.land/r/stilesdev/stiles"
)

const self = "gno.land/r/demo/eventsv1"

func ledger(from, limit int) []rules.ActionRecord { return nil }

// FR-20: every state change emits exactly one event per record, attributed
// to r/stiles: suite changes, runs, findings, suite runs, rule proposals and
// cancellations.
func main(cur realm) {
	admin := testutils.TestAddress("admin")
	stiles.Register(cross(cur), admin, "gno.land/p/stilesdev/tavernpoints/v1",
		"gno.land/p/stilesdev/tavernpoints/v1/harness", h1.New, ledger,
		"checkin=10/cd100; quest=50/unique; cap=1000", 20, "")
	testing.SetRealm(testing.NewUserRealm(admin))
	stiles.AddToSuite(cross(cur), self, "attacker quest q1; attacker quest q1", "replay")
	println(stiles.RunSuite(cross(cur), self))
	println("proposed v", stiles.ProposeRules(cross(cur), self, "checkin=10/cd100; quest=40/unique; cap=1000"))
	stiles.CancelRules(cross(cur), self)
	println(stiles.StatusOf(self), stiles.RecordCount(self))
}

// Output:
// FAIL 1/1
// proposed v 2
// VIOLATION_CONFIRMED 7

// Events:
// [
//   {
//     "type": "Registered",
//     "attrs": [
//       {
//         "key": "path",
//         "value": "gno.land/r/demo/eventsv1"
//       },
//       {
//         "key": "engine",
//         "value": "gno.land/p/stilesdev/tavernpoints/v1"
//       },
//       {
//         "key": "harness",
//         "value": "gno.land/p/stilesdev/tavernpoints/v1/harness"
//       },
//       {
//         "key": "admin",
//         "value": "g1v9jx66twta047h6lta047h6lta047h6l8xuxz4"
//       },
//       {
//         "key": "prev",
//         "value": ""
//       }
//     ],
//     "pkg_path": "gno.land/r/stilesdev/stiles"
//   },
//   {
//     "type": "SuiteChanged",
//     "attrs": [
//       {
//         "key": "path",
//         "value": "gno.land/r/demo/eventsv1"
//       },
//       {
//         "key": "scenario",
//         "value": "f7a7445970c0ef3a92ed7e05e5d3e7059e7bde5a6bf4144c6c6afaf5c195d3dd"
//       },
//       {
//         "key": "suiteVersion",
//         "value": "1"
//       }
//     ],
//     "pkg_path": "gno.land/r/stilesdev/stiles"
//   },
//   {
//     "type": "RunRecorded",
//     "attrs": [
//       {
//         "key": "path",
//         "value": "gno.land/r/demo/eventsv1"
//       },
//       {
//         "key": "run",
//         "value": "run-1"
//       },
//       {
//         "key": "verdict",
//         "value": "VIOLATION"
//       },
//       {
//         "key": "scenario",
//         "value": "f7a7445970c0ef3a92ed7e05e5d3e7059e7bde5a6bf4144c6c6afaf5c195d3dd"
//       }
//     ],
//     "pkg_path": "gno.land/r/stilesdev/stiles"
//   },
//   {
//     "type": "FindingConfirmed",
//     "attrs": [
//       {
//         "key": "path",
//         "value": "gno.land/r/demo/eventsv1"
//       },
//       {
//         "key": "finding",
//         "value": "fnd-1"
//       },
//       {
//         "key": "invariant",
//         "value": "RULES-REPRODUCE"
//       },
//       {
//         "key": "severity",
//         "value": "High"
//       },
//       {
//         "key": "run",
//         "value": "run-1"
//       }
//     ],
//     "pkg_path": "gno.land/r/stilesdev/stiles"
//   },
//   {
//     "type": "SuiteRun",
//     "attrs": [
//       {
//         "key": "path",
//         "value": "gno.land/r/demo/eventsv1"
//       },
//       {
//         "key": "result",
//         "value": "FAIL 1/1"
//       },
//       {
//         "key": "suiteVersion",
//         "value": "1"
//       }
//     ],
//     "pkg_path": "gno.land/r/stilesdev/stiles"
//   },
//   {
//     "type": "RulesProposed",
//     "attrs": [
//       {
//         "key": "path",
//         "value": "gno.land/r/demo/eventsv1"
//       },
//       {
//         "key": "version",
//         "value": "2"
//       },
//       {
//         "key": "activateAt",
//         "value": "143"
//       }
//     ],
//     "pkg_path": "gno.land/r/stilesdev/stiles"
//   },
//   {
//     "type": "RulesCancelled",
//     "attrs": [
//       {
//         "key": "path",
//         "value": "gno.land/r/demo/eventsv1"
//       },
//       {
//         "key": "version",
//         "value": "2"
//       }
//     ],
//     "pkg_path": "gno.land/r/stilesdev/stiles"
//   }
// ]
