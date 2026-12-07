import Link from "next/link";
import { run, ChainError } from "@/lib/gno";
import { config, gnowebUrl } from "@/lib/config";
import { parseTrace } from "@/lib/trace";
import TraceTable from "@/components/TraceTable";
import { EvidenceCheck } from "@/components/ChainCheck";

export const dynamic = "force-dynamic";

export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  let r;
  try { r = await run(id); } catch (e) { return <main className="page"><p className="error">{(e as ChainError).message}</p></main>; }
  if (!r) return <main className="page"><h1>Run {id} not found</h1></main>;
  const t = parseTrace(r.trace);
  const reproduce = `gnokey query vm/qeval -remote ${config.rpc} -data '${config.stiles}.Simulate(\`${r.realm}\`, \`${r.scenario}\`)'`;
  return (
    <main className="page">
      <p className="small"><Link href={"/r/" + r.realm}>{r.realm}</Link></p>
      <h1>{r.id}: <span className={"s-" + r.verdict}>{r.verdict}</span></h1>
      {r.verdict === "VIOLATION"
        ? <p><strong>{r.invariant}</strong> failed first, at step {r.firstFailStep + 1}. Failed: <code>{r.failed}</code>. Severity: <strong className="s-VIOLATION">{r.severity}</strong>.</p>
        : <p>Every promise held after every step.</p>}
      <p className="note">The chain executed these steps inside a transaction, on a fresh sandbox of the engine, and threw the sandbox away. Production state was not touched.</p>
      <dl className="kv">
        <dt>Scenario</dt><dd><code>{r.scenario}</code></dd>
        <dt>Engine</dt><dd><code>{r.engine}</code></dd>
        <dt>Harness</dt><dd><code>{r.harness}</code></dd>
        <dt>Rules</dt><dd>v{r.ruleVersion} <code>{t.header.rules?.replace(/^v\d+ /, "")}</code></dd>
        <dt>Suite</dt><dd>v{r.suiteVersion}</dd>
        <dt>Recorded</dt><dd>block {r.height} by <code>{r.runner}</code></dd>
        <dt>Evidence hash</dt><dd><code>{r.evidenceHash}</code><br /><EvidenceCheck trace={r.trace} suiteVersion={r.suiteVersion} expected={r.evidenceHash} /></dd>
      </dl>
      <h2>Trace</h2>
      <TraceTable trace={t} invariants={[]} />
      <h2>Reproduce it yourself</h2>
      <p className="small">Free and read-only. {r.ruleVersion === r.activeVersion
        ? `While rules v${r.ruleVersion} are active, the output equals this stored trace.`
        : `Rules changed since (now v${r.activeVersion}), so a simulation today uses the new rules; the trace above is the record for v${r.ruleVersion}.`}</p>
      <pre className="box">{reproduce}</pre>
      <p className="small">gnoweb: <a href={gnowebUrl(config.stiles, "run/" + r.id)}>{gnowebUrl(config.stiles, "run/" + r.id)}</a></p>
    </main>
  );
}
