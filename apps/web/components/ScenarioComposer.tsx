"use client";
import { useState } from "react";
import Link from "next/link";
import { config } from "@/lib/config";
import { parseTrace, type Trace } from "@/lib/trace";
import TraceTable from "./TraceTable";
import SignAction from "./SignAction";

/** Write a scenario, simulate it for free, then run it on-chain. */
export default function ScenarioComposer({ path, examples, invariants }: {
  path: string; examples: { text: string; class: string }[]; invariants: string[];
}) {
  const [text, setText] = useState(examples[0]?.text ?? "");
  const [trace, setTrace] = useState<Trace | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [runId, setRunId] = useState("");

  async function preview() {
    setBusy(true); setError(""); setTrace(null); setRunId("");
    const res = await fetch("/api/simulate", { method: "POST", body: JSON.stringify({ path, scenario: text }) });
    const body = await res.json();
    setBusy(false);
    if (!res.ok) { setError(body.error); return; }
    setTrace(parseTrace(body.trace));
  }

  return (
    <div>
      <p className="small muted">
        Steps are separated by <code>;</code>. Each is <code>actor op args</code> or <code>wait N</code>. Actors: alice, bob, carol, attacker, admin.
      </p>
      <textarea rows={3} value={text} onChange={(e) => { setText(e.target.value); setTrace(null); }} spellCheck={false} />
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn" onClick={preview} disabled={busy || !text.trim()}>{busy ? "Simulating…" : "1. Simulate (free)"}</button>
        {examples.map((e) => (
          <button key={e.text} className="btn secondary small" onClick={() => { setText(e.text); setTrace(null); }}>{e.class}</button>
        ))}
      </div>
      {error && <p className="error small">{error}</p>}
      {trace && (
        <div style={{ marginTop: 16 }}>
          <p className={"status s-" + (trace.verdict.startsWith("PASS") ? "PASS" : "VIOLATION")}>{trace.verdict}</p>
          <TraceTable trace={trace} invariants={invariants} />
          <p className="small muted">Nothing was stored. Run it on-chain to make the chain record the verdict:</p>
          <SignAction label="2. Run on-chain" pkgPath={config.stiles} func="Run" args={[path, text]}
            onDone={(r) => { if (r.ok) setRunId("latest"); }} />
          {runId && <p className="small">Recorded. See the <Link href={"/r/" + path + "#runs"}>runs list</Link>.</p>}
        </div>
      )}
    </div>
  );
}
