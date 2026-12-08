import Link from "next/link";
import { run, ChainError } from "@/lib/gno";
import { config, gnowebUrl } from "@/lib/config";
import { parseTrace } from "@/lib/trace";
import TraceTable from "@/components/TraceTable";
import CodePanel from "@/components/CodePanel";
import { EvidenceCheck } from "@/components/ChainCheck";

export const dynamic = "force-dynamic";

export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  let r;
  try { r = await run(id); } catch (e) { return <main className="wrap page-head"><p className="error">{(e as ChainError).message}</p></main>; }
  if (!r) return <main className="wrap page-head"><div className="eyebrow">Run evidence</div><h1 className="title" style={{ marginTop: 10 }}>No run {id}</h1></main>;
  const t = parseTrace(r.trace);
  const bad = r.verdict === "VIOLATION";
  const reproduce = `gnokey query vm/qeval -remote ${config.rpc} \\\n  -data '${config.stiles}.Simulate(\`${r.realm}\`, \`${r.scenario}\`)'`;
  const steps = r.scenario.split(";").map((s) => s.trim());
  return (
    <main>
      <div className="page-head">
        <div className="wrap hero-grid" style={{ alignItems: "start" }}>
          <div>
            <div className="eyebrow">Run evidence · rules v{r.ruleVersion} · suite v{r.suiteVersion}</div>
            <h1 className="title" style={{ margin: "10px 0 18px" }}>{r.id}</h1>
            <div className={"banner " + (bad ? "st-bad" : "st-ok")}>
              <span className="dot" />
              <span className="word">{bad ? `${r.invariant} broken at step ${r.firstFailStep + 1}` : "Every promise held"}</span>
              <code className="small side">{r.verdict}</code>
            </div>
            <p className="scope">
              {bad ? <>Failed: <code>{r.failed}</code>. Severity <strong>{r.severity}</strong>. </> : null}
              The chain executed these steps inside a transaction, on a fresh sandbox of the engine, and threw the
              sandbox away. Production state was not touched.
            </p>
            <div className="card card-pad" style={{ marginTop: 20 }}>
              <dl className="kv">
                <dt>Realm</dt><dd><Link href={"/r/" + r.realm}><code>{r.realm}</code></Link></dd>
                <dt>Engine</dt><dd><code>{r.engine}</code></dd>
                <dt>Harness</dt><dd><code>{r.harness}</code></dd>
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
