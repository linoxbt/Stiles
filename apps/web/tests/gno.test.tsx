// The read path survives a flaky RPC: hung and failed reads are retried (hedged),
// chain errors are not, and the last good answer covers an outage.
import { test } from "node:test";
import assert from "node:assert/strict";
import { qeval, ChainError } from "../lib/gno";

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
  const calls = mockFetch([down, down, down, () => answer("ok-after-retries")]);
  assert.equal(await qeval("RetryProbe()"), "ok-after-retries");
  assert.equal(calls(), 4);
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

test("when the RPC stays down, the last good answer is served", async () => {
  mockFetch([() => answer("fresh")]);
  assert.equal(await qeval("StaleProbe()"), "fresh");
  await new Promise((r) => setTimeout(r, 5_100)); // past the 5 s cache
  const calls = mockFetch([down]);
  assert.equal(await qeval("StaleProbe()"), "fresh");
  assert.equal(calls(), 8);
});

test("with no earlier answer, an outage is a clear error", async () => {
  mockFetch([down]);
  await assert.rejects(qeval("NeverSeenProbe()"), /did not answer/);
});
