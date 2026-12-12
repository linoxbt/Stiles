// The rate limiter keys clients by the address Vercel's edge reports.
import { test } from "node:test";
import assert from "node:assert/strict";
import { allow, clientKey } from "../lib/limit";

const req = (h: Record<string, string>) => new Request("https://x/api/simulate", { method: "POST", headers: h });

test("on Vercel, clients are told apart by x-real-ip", () => {
  assert.equal(clientKey(req({ "x-real-ip": "1.2.3.4" }), true), "1.2.3.4");
  assert.equal(clientKey(req({ "x-vercel-forwarded-for": "5.6.7.8, 10.0.0.1" }), true), "5.6.7.8");
});

test("off Vercel, no client header is trusted", () => {
  assert.equal(clientKey(req({ "x-real-ip": "1.2.3.4", "x-nf-client-connection-ip": "9.9.9.9" }), false), "shared");
});

test("one client hitting the limit does not lock out another", () => {
  process.env.VERCEL = "1";
  try {
    for (let i = 0; i < 30; i++) assert.ok(allow(req({ "x-real-ip": "1.1.1.1" }), "t1", 30));
    assert.equal(allow(req({ "x-real-ip": "1.1.1.1" }), "t1", 30), false);
    assert.equal(allow(req({ "x-real-ip": "2.2.2.2" }), "t1", 30), true);
  } finally {
    delete process.env.VERCEL;
  }
});
