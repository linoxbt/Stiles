import { test } from "node:test";
import assert from "node:assert/strict";
import { parseTrace } from "./trace.ts";
import { gnoQuoted, parseString, parseBool, shellQuote, unquoteGo } from "./qeval.ts";
import { evidenceHash, recordHash, verifyChain } from "./hashes.ts";
import { readableError } from "./errors.ts";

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
  // Go escapes bytes: \xc3\xa9 is one character, é.
  assert.equal(unquoteGo("\\xc3\\xa9"), "é");
  assert.equal(unquoteGo("\\a\\b\\f\\v\\101\\U0001F600"), "\x07\b\f\vA😀");
  assert.equal(unquoteGo("plain é 😀"), "plain é 😀");
  assert.throws(() => unquoteGo("\\q"));
});

test("quoting for commands", () => {
  assert.equal(shellQuote("it's"), "'it'\\''s'");
  assert.equal(gnoQuoted('a"b\\c'), '"a\\"b\\\\c"');
});

test("readable errors", () => {
  assert.equal(readableError("VM panic: ERR_DUP_RUN: run-3"), "This scenario already ran under the active rules; open the existing run.");
  assert.equal(readableError("panic: ERR_SCENARIO_PARSE: scenario: step 2: unknown actor"), "The scenario doesn't parse: step 2: unknown actor");
  assert.equal(readableError("--= Error =--\nData: out of gas"), "The transaction ran out of gas.");
  // The real log: a Go-quoted Data line first, then the plain panic line.
  const log = '--= Error =--\nData: errors.FmtError{format:"ERR_SCENARIO_PARSE: scenario: step 1: wait takes no actor: write \\"wait N\\"", args:[]interface {}(nil)}\nMsg Traces:\n    0  errors.go:103 - VM panic: ERR_SCENARIO_PARSE: scenario: step 1: wait takes no actor: write "wait N"\npanic: ERR_SCENARIO_PARSE: scenario: step 1: wait takes no actor: write "wait N"\n';
  assert.equal(readableError(log), 'The scenario doesn\'t parse: step 1: wait takes no actor: write "wait N"');
});

// Golden values from the r/stiles filetest z3_render_filetest.gno, so the
// web app's hashing provably matches the realm's.
const v2 = "gno.land/r/demo/tavernpoints/v2";
const rec1 = {
  seq: 1, height: 123, kind: "REGISTERED", ref: "gno.land/p/stilesdev/tavernpoints/v2", prevHash: "",
  hash: "61d2cc37345586f28facb5a2ee31467c6ba54bdf40da32bea0fca23de364f1e7", ruleVersion: 1, suiteVersion: 0,
};
const rec2 = {
  seq: 2, height: 123, kind: "SUCCESSOR", ref: "gno.land/r/demo/tavernpoints/v1 (inherited 3 scenarios)", prevHash: rec1.hash,
  hash: "7c030d0c3f54d147912c0430fbd8e6295b928a473f116b53634b916beb930a10", ruleVersion: 1, suiteVersion: 1,
};

test("record hashes match the realm", async () => {
  assert.equal(await recordHash(v2, rec1), rec1.hash);
  assert.equal(await recordHash(v2, rec2), rec2.hash);
  assert.deepEqual(await verifyChain(v2, [rec2, rec1]), { ok: true, checked: 2 });
  const bad = await verifyChain(v2, [{ ...rec2, ref: "tampered" }, rec1]);
  assert.equal(bad.ok, false);
  const gap = await verifyChain(v2, [rec2, { ...rec1, seq: 0 }]);
  assert.equal(gap.ok, false);
});

test("evidence hash matches the realm", async () => {
  const runTrace = [
    "realm gno.land/r/demo/tavernpoints/v1",
    "engine gno.land/p/stilesdev/tavernpoints/v1",
    "harness gno.land/p/stilesdev/tavernpoints/v1/harness",
    "rules v1 checkin=10/cd100; quest=50/unique; cap=1000",
    "scenario attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100",
    "step 1 h=1 attacker quest q1 -> ok",
    "step 2 h=2 attacker quest q2 -> ok",
    "step 3 h=3 attacker claim 100 -> ok | FAIL INV-4 | INV-4: g1tzpstykqdqucv98s268vzs5wznazrerpmrv8l4: claimed 0 != credits 100",
    "step 4 h=4 attacker claim 100 -> ok | FAIL INV-2,INV-4 | INV-2: g1tzpstykqdqucv98s268vzs5wznazrerpmrv8l4: credits 200 > points 100; INV-4: g1tzpstykqdqucv98s268vzs5wznazrerpmrv8l4: claimed 0 != credits 200",
    "verdict VIOLATION at step 3; failed INV-4,INV-2; severity High",
  ].join("\n");
  assert.equal(await evidenceHash(runTrace, 3), "bb775d0a1ef37283cbc7c63ec94e08677a48ff085e292f3376c40c3212a3bfec");
});
