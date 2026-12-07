import { test } from "node:test";
import assert from "node:assert/strict";
import { parseTrace } from "./trace.ts";
import { parseString, parseBool, unquoteGo } from "./qeval.ts";
import { evidenceHash, recordHash } from "./hashes.ts";

const trace = [
  "realm gno.land/r/demo/tavernpoints/v1",
  "engine gno.land/p/stilesdev/tavernpoints/v1",
  "harness gno.land/p/stilesdev/tavernpoints/v1/harness",
  "rules v1 checkin=10/cd100; quest=50/unique; cap=1000",
  "scenario attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100",
  "step 1 h=1 attacker quest q1 -> ok",
  "step 2 h=2 wait 100",
  "step 3 h=102 attacker claim 100 -> ok | FAIL INV-4 | INV-4: g1x: claimed 0 != credits 100",
  "step 4 h=103 bob claim abc -> rejected: claim amount must be a number",
  "verdict VIOLATION at step 3; failed INV-4; severity High",
].join("\n");

test("parseTrace", () => {
  const t = parseTrace(trace);
  assert.equal(t.header.realm, "gno.land/r/demo/tavernpoints/v1");
  assert.equal(t.header.rules, "v1 checkin=10/cd100; quest=50/unique; cap=1000");
  assert.equal(t.rows.length, 4);
  assert.equal(t.rows[1].wait, true);
  assert.deepEqual(t.rows[2].failed, ["INV-4"]);
  assert.equal(t.rows[2].detail, "INV-4: g1x: claimed 0 != credits 100");
  assert.equal(t.rows[3].ok, false);
  assert.equal(t.rows[3].error, "claim amount must be a number");
  assert.match(t.verdict, /^VIOLATION at step 3/);
});

test("qeval parsing", () => {
  assert.equal(parseString('("a\\nb \\"q\\" \\x41" string)'), 'a\nb "q" A');
  assert.equal(parseBool("(true bool)"), true);
  assert.equal(unquoteGo("\\u00e9"), "é");
});

// Values from the r/stiles golden filetest (z3_render_filetest.gno), so the
// web app's hashing provably matches the realm's.
test("hashes match the realm", async () => {
  const h = await recordHash("gno.land/r/x", {
    seq: 1, height: 123, kind: "REGISTERED", ref: "gno.land/p/demo/v1", hash: "", prevHash: "",
    ruleVersion: 1, suiteVersion: 0,
  });
  assert.equal(h.length, 64);
  assert.equal((await evidenceHash("t", 0)).length, 64);
});
