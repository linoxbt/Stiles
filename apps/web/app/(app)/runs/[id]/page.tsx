import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import AutoRefresh from "@/components/AutoRefresh";
import { freshnessOf, messageOf, run } from "@/lib/gno";
import Freshness from "@/components/Freshness";
import { RUN_RE } from "@/lib/ids";
import { gnoQuoted, shellQuote } from "@/lib/qeval";
import { config, gnowebUrl } from "@/lib/config";
import { parseTrace } from "@/lib/trace";
import TraceTable from "@/components/TraceTable";
import CodePanel from "@/components/CodePanel";
import { EvidenceCheck } from "@/components/ChainCheck";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: decodeURIComponent((await params).id) + " evidence" };
}

export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await params).id);
  if (!RUN_RE.test(id)) notFound();
  let r;
  try { r = await run(id); } catch (e) {
    return <main className="wrap page-head"><div className="eyebrow">Run evidence</div><h1 className="title" style={{ marginTop: 10 }}>{id}</h1><p className="error" role="alert">{messageOf(e)}</p></main>;
  }
  if (!r) {
    // Right after this browser's own transaction the RPC node it reads from
    // may be a block behind: say so and re-read, instead of "not found".
    if ((await cookies()).get("stiles_fresh")) {
      return (
        <main className="wrap page-head" aria-busy="true">
          <AutoRefresh seconds={3} />
          <div className="eyebrow">Run evidence</div>
          <h1 className="title" style={{ marginTop: 10 }}>{id}</h1>
          <p>Your transaction was included, but the RPC hasn&apos;t caught up with it yet. This page re-reads the chain every few seconds.</p>
        </main>
      );
    }
    notFound();
  }
  const t = parseTrace(r.trace);
  const bad = r.verdict === "VIOLATION";
  // Quoted twice: a Gno string inside one shell word, whatever the text holds.
  const expr = `${config.stiles}.Simulate(${gnoQuoted(r.realm)}, ${gnoQuoted(r.scenario)})`;
  const reproduce = `gnokey query vm/qeval -remote ${shellQuote(config.rpc)} \\\n  -data ${shellQuote(expr)}`;
  const steps = r.scenario.split(";").map((s) => s.trim());
  return (
    <main>
      <div className="page-head">
        <div className="wrap hero-grid" style={{ alignItems: "start" }}>
          <div>
            <div className="eyebrow">Run evidence · rules v{r.ruleVersion} · suite v{r.suiteVersion}</div>
            <h1 className="title" style={{ margin: "10px 0 18px" }}>{r.id}</h1>
            {freshnessOf(r)?.stale && <Freshness f={freshnessOf(r)} />}
            <div className={"banner " + (bad ? "st-bad" : "st-ok")}>
              <span className="dot" />
              <span className="word">{bad ? `${r.invariant} broken at step ${r.firstFailStep + 1}` : "Every promise held"}</span>
              <code className="small banner-side">{r.verdict}</code>
            </div>
            <p className="scope">
              {bad ? <>Failed: <code>{r.failed}</code>. Severity <strong>{r.severity}</strong>. </> : null}
              The chain executed these steps inside a transaction, on a fresh sandbox of the engine, and threw the
              sandbox away. Production state was not touched.
            </p>
            <div className="card card-pad" style={{ marginTop: 20 }}>
              <dl className="kv">
                <dt>Realm</dt><dd><Link href={"/r/" + r.realm}><code>{r.realm}</code></Link></dd>
                <dt>Engine</dt><dd><a href={gnowebUrl(r.engine)}><code>{r.engine}</code></a> <span className="muted small">declared</span></dd>
                <dt>Harness</dt><dd><a href={gnowebUrl(r.harness)}><code>{r.harness}</code></a> <span className="muted small">declared</span></dd>
                <dt>Rules</dt><dd>v{r.ruleVersion} <code>{t.header.rules?.replace(/^v\d+ /, "")}</code></dd>
                <dt>Recorded</dt><dd>block {r.height} by <code>{r.runner}</code></dd>
                <dt>Evidence</dt><dd><code>{r.evidenceHash}</code><br /><EvidenceCheck trace={r.trace} suiteVersion={r.suiteVersion} expected={r.evidenceHash} /></dd>
              </dl>
            </div>
          </div>
          <div>
            <CodePanel tabs={["scenario"]} copy={r.scenario}>
              <pre className="code">{steps.map((s, i) => (
                <span key={i}><span className="ln">{i + 1}</span><span className="k">{s.split(" ")[0]}</span> {s.split(" ").slice(1).join(" ")}{"\n"}</span>
              ))}</pre>
            </CodePanel>
            <CodePanel label="Reproduce, free and read-only" copy={reproduce.replace("\\\n  ", "")}
              right={<span className={"vpill " + (bad ? "bad" : "ok")}>{r.verdict}</span>}>
              <pre className="code" style={{ whiteSpace: "pre-wrap", wordBreak: "break-all" }}>{reproduce}</pre>
            </CodePanel>
            <p className="small muted" style={{ marginTop: 10 }}>
              {r.ruleVersion === r.activeVersion
                ? `While rules v${r.ruleVersion} are active, the output equals the stored trace below.`
                : `Rules changed since (now v${r.activeVersion}); the trace below is the record for v${r.ruleVersion}.`}
              {" "}<a className="link-accent" href={gnowebUrl(config.stiles, "run/" + r.id)}>Same run on gnoweb ↗</a>
            </p>
          </div>
        </div>
      </div>
      <section className="section">
        <div className="wrap">
          <div className="eyebrow">Trace</div>
          <h2 className="h2" style={{ margin: "8px 0 16px" }}>Every promise, after every step.</h2>
          <TraceTable trace={t} invariants={[]} />
        </div>
      </section>
    </main>
  );
}
