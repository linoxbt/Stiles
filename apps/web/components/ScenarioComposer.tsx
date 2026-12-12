"use client";
import { useRef, useState } from "react";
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
  // The verdict on screen and the text it was computed for travel together,
  // and only that text is ever signed.
  const [sim, setSim] = useState<{ text: string; trace: Trace } | null>(null);
  const seq = useRef(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [recorded, setRecorded] = useState(false);

  async function preview() {
    const mine = ++seq.current;
    const sent = text;
    setBusy(true); setError(""); setSim(null); setRecorded(false);
    try {
      const res = await fetch("/api/simulate", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path, scenario: sent }),
      });
      const body = await res.json().catch(() => ({ error: "The preview service sent an unreadable answer." }));
      if (mine !== seq.current) return; // a newer edit or preview replaced this one
      if (!res.ok || typeof body.trace !== "string") { setError(body.error ?? "The preview failed."); return; }
      setSim({ text: sent, trace: parseTrace(body.trace) });
    } catch {
      if (mine === seq.current) setError("Couldn't reach the preview service. Check your connection and try again.");
    } finally {
      if (mine === seq.current) setBusy(false);
    }
  }
  function edit(next: string) {
    seq.current++; // drop any answer still on its way
    setText(next); setSim(null); setBusy(false); setRecorded(false);
  }
  const trace = sim && sim.text === text ? sim.trace : null;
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
          readOnly={busy} aria-busy={busy} onChange={(e) => edit(e.target.value)} />
      </div>
      <div className="pills">
        <button className="btn" onClick={preview} disabled={busy || !text.trim()}>{busy ? "Simulating…" : "Simulate, free"}</button>
        <span className="eyebrow" style={{ marginLeft: 8 }}>Suite</span>
        {examples.map((e) => (
          <button key={e.text} className="pill" onClick={() => edit(e.text)}>{e.class}</button>
        ))}
      </div>
      {error && <p className="error small" role="alert">{error}</p>}
      {trace && sim && (
        <div style={{ marginTop: 18 }}>
          <div className={"banner " + (pass ? "st-ok" : "st-bad")}>
            <span className="dot" /><span className="word">{pass ? "Every promise held" : "Promise broken"}</span>
            <span className="banner-side mono small">simulated · nothing stored</span>
          </div>
          <p className="mono small" style={{ margin: "10px 0 12px" }}>{trace.verdict}</p>
          <TraceTable trace={trace} invariants={invariants} />
          <div style={{ marginTop: 16 }}>
            <SignAction label="Run it on-chain" pkgPath={config.stiles} func="Run" args={[path, sim.text]}
              after={"/r/" + path + "/-/runs"} onDone={(r) => { if (r.ok) setRecorded(true); }} />
          </div>
          {recorded && <p className="small">Recorded. It's in the <Link className="link-accent" href={"/r/" + path + "/-/runs"}>runs list</Link>.</p>}
        </div>
      )}
    </div>
  );
}
