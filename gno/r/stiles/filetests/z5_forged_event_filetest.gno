// PKGPATH: gno.land/r/demo/forger
package forger

import (
	"gno.land/p/nt/testutils/v0"
	"gno.land/p/stilesdev/stiles/rules"
	"gno.land/p/stilesdev/stiles/testharness"
	"gno.land/r/stilesdev/stiles"
)

func ledger(from, limit int) []rules.ActionRecord { return nil }

// Security review: harness code runs under r/stiles' storage authority, so we
// checked whether a malicious harness can forge Stiles events. It can emit an
// event named FindingConfirmed, but the event carries the harness package's
// pkg_path, not r/stiles', and the run records no finding. Indexers filter on
// pkg_path == r/stiles (and can confirm with FindingIDs / RunSummary).
func main(cur realm) {
	stiles.Register(cross(cur), testutils.TestAddress("admin"), "gno.land/p/stilesdev/stiles/testharness",
		"gno.land/p/stilesdev/stiles/testharness", testharness.Counter, ledger, "checkin=10", 10, "")
	id := stiles.Run(cross(cur), "gno.land/r/demo/forger", "alice forge")
	println(stiles.RunSummary(id)[:len(id)+30])
	println("findings recorded:", len(stiles.FindingIDs("gno.land/r/demo/forger")))
}

// Output:
// run-1 gno.land/r/demo/forger PASS 0
// findings recorded: 0

// Events:
// [
//   {
//     "type": "Registered",
//     "attrs": [
//       {
//         "key": "path",
//         "value": "gno.land/r/demo/forger"
//       },
//       {
//         "key": "engine",
//         "value": "gno.land/p/stilesdev/stiles/testharness"
//       },
//       {
//         "key": "harness",
//         "value": "gno.land/p/stilesdev/stiles/testharness"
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
//     "type": "FindingConfirmed",
//     "attrs": [
//       {
//         "key": "finding",
//         "value": "fnd-forged"
//       },
//       {
//         "key": "invariant",
//         "value": "INV-FAKE"
//       }
//     ],
//     "pkg_path": "gno.land/p/stilesdev/stiles/testharness"
//   },
//   {
//     "type": "RunRecorded",
//     "attrs": [
//       {
//         "key": "path",
//         "value": "gno.land/r/demo/forger"
//       },
//       {
//         "key": "run",
//         "value": "run-1"
//       },
//       {
//         "key": "verdict",
//         "value": "PASS"
//       },
//       {
//         "key": "scenario",
//         "value": "4b71f5415db56d4c3242f26396ce3ea5c09f26d84856a6bec72417bf0c87eeb4"
//       }
//     ],
//     "pkg_path": "gno.land/r/stilesdev/stiles"
//   }
// ]
