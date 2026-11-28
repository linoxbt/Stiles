// PKGPATH: gno.land/r/demo/tavern
package tavern

import (
	"gno.land/p/nt/testutils/v0"
	"gno.land/p/stilesdev/stiles/rules"
	"gno.land/p/stilesdev/stiles/spec"
	"gno.land/r/stilesdev/stiles"
)

func factory() spec.Harness                       { return nil }
func ledger(from, limit int) []rules.ActionRecord { return nil }

func main(cur realm) {
	admin := testutils.TestAddress("admin")
	stiles.Register(cross(cur), admin, "gno.land/p/demo/tavern/v1", "gno.land/p/demo/tavern/v1/harness",
		factory, ledger, "quest=50/unique; checkin=10/cd100; cap=1000", 20, "")
	println(stiles.StatusOf("gno.land/r/demo/tavern"))
	println(stiles.ActiveRules("gno.land/r/demo/tavern").Encode())
	println(stiles.Latest("gno.land/r/demo/tavern").Kind)
}

// Output:
// REGISTERED
// checkin=10/cd100; quest=50/unique; cap=1000
// REGISTERED

// Events:
// [
//   {
//     "type": "Registered",
//     "attrs": [
//       {
//         "key": "path",
//         "value": "gno.land/r/demo/tavern"
//       },
//       {
//         "key": "engine",
//         "value": "gno.land/p/demo/tavern/v1"
//       },
//       {
//         "key": "harness",
//         "value": "gno.land/p/demo/tavern/v1/harness"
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
//   }
// ]
