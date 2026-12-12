// T-F-1: the status banner states its scope for every status; the trace
// table marks the first failing row, for sighted and screen-reader users.
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import StatusBanner from "@/components/StatusBanner";
import TraceTable from "@/components/TraceTable";
import { parseTrace } from "@/lib/trace";
import { statusHeadline } from "@/lib/status";
import type { Status } from "@/lib/types";

const statuses: Status[] = ["UNREGISTERED", "REGISTERED", "UNTESTED", "VERIFIED", "OUTDATED", "VIOLATION_CONFIRMED", "SUPERSEDED"];

test("StatusBanner shows status, scope, IsVerified and the not-proof line for every status", () => {
  for (const st of statuses) {
    const scope = "Scope sentence for " + st + ".";
    const html = renderToStaticMarkup(<StatusBanner status={st} scope={scope} flags={["RULE_CHANGE_PENDING"]} />);
    assert.ok(html.includes(`<span class="sr-only">Status: </span>${statusHeadline[st]}</span>`), st);
    assert.ok(html.includes(`<p class="scope">${scope}</p>`), st);
    assert.ok(html.includes("IsVerified = " + (st === "VERIFIED")), st);
    assert.ok(html.includes("Stiles never says a realm is safe"), st);
    assert.ok(html.includes("RULE CHANGE PENDING"), st);
  }
});

const trace = parseTrace([
  "realm gno.land/r/demo/tavernpoints/v1",
  "rules v1 checkin=10/cd100",
  "step 1 h=1 attacker quest q1 -> ok",
  "step 2 h=2 attacker quest q2 -> ok",
  "step 3 h=3 attacker claim 100 -> ok | FAIL INV-4 | INV-4: claimed 0 != credits 100",
  "step 4 h=4 attacker claim 100 -> ok | FAIL INV-2,INV-4 | INV-2: credits 200 > points 100",
  "verdict VIOLATION at step 3; failed INV-4,INV-2; severity High",
].join("\n"));

test("TraceTable pins exactly the first failing row", () => {
  const html = renderToStaticMarkup(<TraceTable trace={trace} invariants={["INV-1", "INV-2", "INV-4"]} />);
  const rows = html.split("<tr").slice(2); // skip the header row
  assert.equal(rows.length, 4);
  assert.ok(rows[2].startsWith(' class="pinned"'), rows[2]);
  assert.ok(rows[2].includes('aria-current="step"'));
  assert.ok(rows[2].includes("(first failure)"));
  for (const i of [0, 1, 3]) assert.ok(!rows[i].includes("pinned") && !rows[i].includes("aria-current"), "row " + i);
  assert.ok(rows[3].includes('class="fail">INV-2<span class="sr-only"> broken</span>'));
  assert.ok(html.includes("<caption"));
});
