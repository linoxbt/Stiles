// The read path survives a flaky RPC: hung and failed reads are retried (hedged),
// chain errors are not, and the last good answer covers an outage.
import { test } from "node:test";
import assert from "node:assert/strict";
import { qeval, summary, run, freshnessOf, ChainError } from "../lib/gno";

const answer = (text: string) =>
  new Response(JSON.stringify({ result: { response: { ResponseBase: { Data: Buffer.from(text).toString("base64") } } } }));
const chainError = (log: string) =>
  new Response(JSON.stringify({ result: { response: { ResponseBase: { Error: { "@type": "/vm.VMError" }, Log: log } } } }));

function mockFetch(steps: ((signal?: AbortSignal) => Response | Promise<Response>)[]) {
  let calls = 0;
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    const step = steps[Math.min(calls++, steps.length - 1)];
    return step(init?.signal ?? undefined);
  }) as typeof fetch;
  return () => calls;
}
const down = () => { throw new TypeError("fetch failed"); };
// A request that never answers until it is aborted, like the hung RPC calls.
const hang = (signal?: AbortSignal) =>
  new Promise<Response>((_, reject) => signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))));
const lagging = () =>
  new Response(JSON.stringify({ result: { response: { ResponseBase: { Error: { "@type": "/vm.InvalidPkgPathError" }, Log: "package not found: gno.land/r/x/stiles" } } } }));

test("a read that fails on the network is retried until it answers", async () => {
  const calls = mockFetch([down, down, () => answer("ok-after-retries")]);
  assert.equal(await qeval("RetryProbe()"), "ok-after-retries");
  assert.equal(calls(), 3);
});

test("a hung request doesn't hold the page: a second attempt starts and wins", async () => {
  mockFetch([hang, () => answer("hedged")]);
  const t = Date.now();
  assert.equal(await qeval("HedgeProbe()"), "hedged");
  assert.ok(Date.now() - t < 2_000, "answered by the hedged attempt, not after the timeout");
});

test("a lagging node's 'package not found' is retried", async () => {
  const calls = mockFetch([lagging, lagging, () => answer("found")]);
  assert.equal(await qeval("LagProbe()"), "found");
  assert.equal(calls(), 3);
});

test("a chain error is reported at once, not retried", async () => {
  const calls = mockFetch([() => chainError("unknown realm"), () => answer("never")]);
  await assert.rejects(qeval("ChainErrorProbe()"), ChainError);
  assert.equal(calls(), 1);
});

test("a scenario that echoes 'InvalidPkgPathError' is a chain error, not a lagging node", async () => {
  const calls = mockFetch([() => chainError("ERR_SCENARIO_PARSE: unknown actor \"InvalidPkgPathError\" package not found"), () => answer("never")]);
  await assert.rejects(qeval("EchoProbe()"), ChainError);
  assert.equal(calls(), 1);
});

test("hedging is capped: a dead RPC gets at most 3 attempts per read", async () => {
  const calls = mockFetch([down]);
  await assert.rejects(qeval("CapProbe()"), /did not answer/);
  assert.equal(calls(), 3);
});

test("at most 24 requests are in flight at once, however many reads are waiting", async () => {
  let now = 0, peak = 0;
  globalThis.fetch = (async () => {
    now++; peak = Math.max(peak, now);
    await new Promise((r) => setTimeout(r, 30));
    now--;
    return answer("x");
  }) as typeof fetch;
  await Promise.all(Array.from({ length: 60 }, (_, i) => qeval("Busy" + i + "()")));
  assert.ok(peak <= 24, "peak " + peak);
});

const quoted = (json: string) => '("' + json.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '" string)';

test("a fresh answer is marked fresh; past 5 s with the RPC down, the old answer is served and marked stale", async () => {
  mockFetch([() => answer(quoted('{"status":"VERIFIED"}'))]);
  const a = await summary("gno.land/r/demo/fresh");
  assert.equal(a.status, "VERIFIED");
  assert.equal(freshnessOf(a)?.stale, false);
  await new Promise((r) => setTimeout(r, 5_100)); // past the 5 s limit for a status
  const calls = mockFetch([down]);
  const b = await summary("gno.land/r/demo/fresh");
  assert.equal(b.status, "VERIFIED");
  assert.equal(freshnessOf(b)?.stale, true);
  assert.equal(calls(), 3);
});

test("a status is never served from memory when it is more than 5 s old", async () => {
  mockFetch([() => answer(quoted('{"status":"VERIFIED"}'))]);
  assert.equal((await summary("gno.land/r/demo/age")).status, "VERIFIED");
  await new Promise((r) => setTimeout(r, 5_100));
  mockFetch([() => answer(quoted('{"status":"OUTDATED"}'))]);
  assert.equal((await summary("gno.land/r/demo/age")).status, "OUTDATED");
});

test("with no earlier answer, an outage is a clear error", async () => {
  mockFetch([down]);
  await assert.rejects(qeval("NeverSeenProbe()"), /did not answer/);
});

test("a run is re-read like live data (its active rules change), and an outage serves the last answer, marked stale", async () => {
  mockFetch([() => answer(quoted('{"id":"run-7","activeVersion":1}'))]);
  assert.equal((await run("run-7"))?.activeVersion, 1);
  await new Promise((r) => setTimeout(r, 5_100));
  mockFetch([() => answer(quoted('{"id":"run-7","activeVersion":2}'))]);
  const fresh = await run("run-7");
  assert.equal(fresh?.activeVersion, 2, "not held as immutable");
  assert.equal(freshnessOf(fresh)?.stale, false);
  await new Promise((r) => setTimeout(r, 5_100));
  mockFetch([down]);
  const old = await run("run-7");
  assert.equal(old?.activeVersion, 2);
  assert.equal(freshnessOf(old)?.stale, true);
});
