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
  const [text, setText] = useState(examples.find((e) => e.class.includes("claim") || e.class.includes("replay"))?.text ?? examples[0]?.text ?? "");
  const [trace, setTrace] = useState<Trace | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [recorded, setRecorded] = useState(false);

  async function preview() {
    setBusy(true); setError(""); setTrace(null); setRecorded(false);
    try {
      const res = await fetch("/api/simulate", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path, scenario: text }),
      });
      const body = await res.json().catch(() => ({ error: "The preview service sent an unreadable answer." }));
      if (!res.ok || typeof body.trace !== "string") { setError(body.error ?? "The preview failed."); return; }
      setTrace(parseTrace(body.trace));
    } catch {
      setError("Couldn't reach the preview service. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  const pass = trace?.verdict.startsWith("PASS");

  return (
    <div>
      <div className="panel">
        <div className="panel-head">
          <span className="tab on">scenario</span>
          <span className="right">actors: alice bob carol attacker admin · steps split by ; · args: letters, digits, _ . : -</span>
        </div>
        <label htmlFor="scenario-text" className="sr-only">Scenario steps</label>
        <textarea id="scenario-text" className="editor" rows={3} value={text} spellCheck={false}
          onChange={(e) => { setText(e.target.value); setTrace(null); }} />
      </div>
      <div className="pills">
        <button className="btn" onClick={preview} disabled={busy || !text.trim()}>{busy ? "Simulating…" : "Simulate, free"}</button>
        <span className="eyebrow" style={{ marginLeft: 8 }}>Suite</span>
        {examples.map((e) => (
          <button key={e.text} className="pill" onClick={() => { setText(e.text); setTrace(null); }}>{e.class}</button>
        ))}
      </div>
      {error && <p className="error small" role="alert">{error}</p>}
      {trace && (
        <div style={{ marginTop: 18 }}>
          <div className={"banner " + (pass ? "st-ok" : "st-bad")}>
            <span className="dot" /><span className="word">{pass ? "Every promise held" : "Promise broken"}</span>
            <span className="banner-side mono small">simulated · nothing stored</span>
          </div>
          <p className="mono small" style={{ margin: "10px 0 12px" }}>{trace.verdict}</p>
          <TraceTable trace={trace} invariants={invariants} />
          <div style={{ marginTop: 16 }}>
            <SignAction label="Run it on-chain" pkgPath={config.stiles} func="Run" args={[path, text]}
              after={"/r/" + path + "/-/runs"} onDone={(r) => { if (r.ok) setRecorded(true); }} />
          </div>
          {recorded && <p className="small">Recorded. It's in the <Link className="link-accent" href={"/r/" + path + "/-/runs"}>runs list</Link>.</p>}
        </div>
      )}
    </div>
  );
}
