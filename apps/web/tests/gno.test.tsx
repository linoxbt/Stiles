// The read path survives a flaky RPC: network failures are retried, chain
// errors are not, and the last good answer covers an outage.
import { test } from "node:test";
import assert from "node:assert/strict";
import { qeval, ChainError } from "../lib/gno";

const answer = (text: string) =>
  new Response(JSON.stringify({ result: { response: { ResponseBase: { Data: Buffer.from(text).toString("base64") } } } }));
const chainError = (log: string) =>
  new Response(JSON.stringify({ result: { response: { ResponseBase: { Error: { "@type": "/vm.VMError" }, Log: log } } } }));

function mockFetch(steps: (() => Response)[]) {
  let calls = 0;
  globalThis.fetch = (async () => {
    const step = steps[Math.min(calls++, steps.length - 1)];
    return step();
  }) as typeof fetch;
  return () => calls;
}
const down = () => { throw new TypeError("fetch failed"); };

test("a read that fails on the network is retried until it answers", async () => {
  const calls = mockFetch([down, down, down, () => answer("ok-after-retries")]);
  assert.equal(await qeval("RetryProbe()"), "ok-after-retries");
  assert.equal(calls(), 4);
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
  assert.equal(calls(), 4);
});

test("with no earlier answer, an outage is a clear error", async () => {
  mockFetch([down]);
  await assert.rejects(qeval("NeverSeenProbe()"), /did not answer/);
});
