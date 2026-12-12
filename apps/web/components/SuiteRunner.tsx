"use client";
import { useRef, useState } from "react";
import { config } from "@/lib/config";
import { parseTrace } from "@/lib/trace";
import SignAction from "./SignAction";

type Result = { text: string; verdict: string; error?: string };

/**
 * RunSuite, simulate first (spec 12.1): every suite scenario is previewed for
 * free, then the whole suite can be run on-chain in one transaction.
 */
export default function SuiteRunner({ path, suite, runsAfter }: { path: string; suite: { text: string; class: string }[]; runsAfter: string }) {
  const [results, setResults] = useState<Result[] | null>(null);
  const [busy, setBusy] = useState(false);
  const key = useRef("");

  async function simulateAll() {
    setBusy(true);
    const out: Result[] = [];
    setResults(out);
    for (const e of suite) {
      let r: Result;
      try {
        const res = await fetch("/api/simulate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path, scenario: e.text }) });
        const body = await res.json().catch(() => ({}));
        r = res.ok && typeof body.trace === "string" ? { text: e.text, verdict: parseTrace(body.trace).verdict } : { text: e.text, verdict: "", error: body.error ?? "The preview failed." };
      } catch {
        r = { text: e.text, verdict: "", error: "Couldn't reach the preview service." };
      }
      out.push(r);
      setResults([...out]);
    }
    key.current = suite.map((e) => e.text).join("\n");
    setBusy(false);
  }

  const done = !busy && results && results.length === suite.length && key.current === suite.map((e) => e.text).join("\n");
  const passes = results?.filter((r) => r.verdict.startsWith("PASS")).length ?? 0;
  return (
    <div>
      <div className="row">
        <button className="btn" onClick={simulateAll} disabled={busy}>{busy ? `Simulating ${Math.min(suite.length, (results?.length ?? 0) + 1)} of ${suite.length}…` : "Simulate the suite, free"}</button>
        {done && <span className="mono small">{passes} of {suite.length} pass under the active rules</span>}
      </div>
      {results && results.length > 0 && (
        <ul className="sim-list" aria-live="polite">
          {results.map((r, i) => (
            <li key={i}><span className={"tag " + (r.error ? "warn" : r.verdict.startsWith("PASS") ? "ok" : "bad")}>{r.error ? "error" : r.verdict.split(" ")[0]}</span> <code>{r.text}</code>{r.error && <span className="small error"> {r.error}</span>}</li>
          ))}
        </ul>
      )}
      {done && (
        <div style={{ marginTop: 14 }}>
          <SignAction label="Run the suite on-chain" pkgPath={config.stiles} func="RunSuite" args={[path]} after={runsAfter} />
        </div>
      )}
    </div>
  );
}
