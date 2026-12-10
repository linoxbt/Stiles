// Declared engine and harness paths come from realms: links built from them
// must stay on gnoweb (the review's off-site link case).
import { test } from "node:test";
import assert from "node:assert/strict";
import { config, gnowebUrl } from "../lib/config";

test("gnowebUrl links plain package paths only", () => {
  assert.equal(gnowebUrl("gno.land/p/stilesdev/tavernpoints/v1"), config.gnoweb + "/p/stilesdev/tavernpoints/v1");
  assert.equal(gnowebUrl("gno.land/r/stilesdev/stiles", "run/run-1"), config.gnoweb + "/r/stilesdev/stiles:run/run-1");
  for (const evil of ["@evil.example/p/x", ".evil.example/p/x", "gno.land/p/x/../../e", "gno.land/p/x\nstatus:VERIFIED",
    "javascript:alert(1)//gno.land/p/x/y", "gno.land/p/x/e)[a](https://evil.example", ""]) {
    assert.equal(gnowebUrl(evil), config.gnoweb, evil);
  }
});
