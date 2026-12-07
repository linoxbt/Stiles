import Link from "next/link";
import { summary, ChainError } from "@/lib/gno";
import { config, gnowebUrl } from "@/lib/config";
import StatusLine from "@/components/StatusLine";
import ScenarioComposer from "@/components/ScenarioComposer";
import SignAction from "@/components/SignAction";
import { RecordChainCheck } from "@/components/ChainCheck";

export const dynamic = "force-dynamic";

function describe(rules: string): string[] {
  return rules.split(";").map((e) => e.trim()).filter(Boolean).map((e) => {
    const [name, value] = e.split("=");
    if (name === "cap") return `at most ${value} points per patron`;
    const [pts, ...flags] = value.split("/");
    let s = `${name} earns ${pts} points`;
    for (const f of flags) {
      if (f === "unique") s += ", once per nonce";
      else if (f.startsWith("cd")) s += `, at most once per ${f.slice(2)} blocks`;
    }
    return s;
  });
}

export default async function RealmPage({ params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.map(decodeURIComponent).join("/");
  let s;
  try { s = await summary(path); } catch (e) {
    return <main className="page"><h1>{path}</h1><p className="error">{(e as ChainError).message}</p>
      <p>gnoweb fallback: <a href={gnowebUrl(config.stiles, "realm/" + path)}>{gnowebUrl(config.stiles, "realm/" + path)}</a></p></main>;
  }
  if (s.status === "UNREGISTERED") {
    return <main className="page"><h1><code>{path}</code></h1><StatusLine status={s.status} scope={s.scope} />
      <p>A realm registers itself by calling <code>stiles.Register</code> from its own code, so nobody can register someone else's realm.</p></main>;
  }
  const invIds = (s.promises ?? []).map((p) => p.id);
  const examples = (s.suite ?? []).slice(0, 6).map((e) => ({ text: e.text, class: e.class }));
  const blocksLeft = s.pending ? s.pending.activateAt - (s.height ?? 0) : 0;

  return (
    <main className="page layout">
      <aside className="spine">
        <a href="#rules">Rules</a><a href="#promises">Promises</a><a href="#tests">Tests</a>
        <a href="#runs">Runs &amp; findings</a><a href="#audit">Live audit</a><a href="#timeline">Timeline</a><a href="#use">Use it</a>
      </aside>
      <div>
        <h1><code style={{ fontSize: 20 }}>{path}</code></h1>
        <StatusLine status={s.status} scope={s.scope} flags={s.flags} />
        <dl className="kv">
          <dt>Engine</dt><dd><code>{s.engine}</code></dd>
          <dt>Harness</dt><dd><code>{s.harness}</code> <span className="muted small">(the test adapter, public and immutable)</span></dd>
          <dt>Admin</dt><dd><code>{s.admin}</code></dd>
          <dt>Registered</dt><dd>block {s.registeredAt}; rule changes wait {s.minDelay} blocks</dd>
          {s.prev && <><dt>Predecessor</dt><dd><Link href={"/r/" + s.prev}><code>{s.prev}</code></Link></dd></>}
          {s.next && <><dt>Successor</dt><dd><Link href={"/r/" + s.next}><code>{s.next}</code></Link></dd></>}
        </dl>

        <h2 id="rules">Rules v{s.activeVersion}</h2>
        <ul>{describe(s.rules ?? "").map((d) => <li key={d}>{d}</li>)}</ul>
        <p className="small muted">Raw: <code>{s.rules}</code></p>
        {s.pending && (
          <div className="statusline s-OUTDATED">
            <div className="status">Rules v{s.pending.version} pending</div>
            <p className="scope">Activates at block {s.pending.activateAt}, in {blocksLeft} blocks. Changes:</p>
            <table><tbody>{s.pending.diff.map((d) => {
              const [field, change] = d.split(/ (.+)/);
              return <tr key={d}><td><code>{field}</code></td><td>{change}</td></tr>;
            })}</tbody></table>
          </div>
        )}
        <table>
          <thead><tr><th>Version</th><th>Rules</th><th>Proposed</th><th>Activates</th><th>State</th></tr></thead>
          <tbody>{(s.versions ?? []).map((v) => (
            <tr key={v.version}><td>v{v.version}</td><td><code>{v.text}</code></td><td>{v.proposedAt}</td><td>{v.activateAt}</td><td>{v.state}</td></tr>
          ))}</tbody>
        </table>

        <h2 id="promises">Promises</h2>
        <p className="small muted">Checked after every step of every run.</p>
        <table>
          <thead><tr><th>ID</th><th>Severity</th><th>Promise</th></tr></thead>
          <tbody>{(s.promises ?? []).map((p) => <tr key={p.id}><td><code>{p.id}</code></td><td>{p.severity}</td><td>{p.desc}</td></tr>)}</tbody>
        </table>

        <h2 id="tests">Tests: suite v{s.suiteVersion}</h2>
        <table>
          <thead><tr><th>#</th><th>Class</th><th>Scenario</th><th>Under rules v{s.activeVersion}</th></tr></thead>
          <tbody>{(s.suite ?? []).map((e, i) => (
            <tr key={e.hash}>
              <td>{i + 1}</td><td>{e.class}</td><td><code>{e.text}</code></td>
              <td>{e.run ? <Link href={"/runs/" + e.run} className={"status s-" + e.verdict}>{e.verdict}</Link> : <span className="muted">not run</span>}</td>
            </tr>
          ))}</tbody>
        </table>
        {(s.suite ?? []).length > 0 && <SignAction label="Run the suite on-chain" pkgPath={config.stiles} func="RunSuite" args={[path]} />}
        <h3 style={{ marginTop: 24 }}>Try to break a promise</h3>
        <ScenarioComposer path={path} examples={examples} invariants={invIds} />

        <h2 id="runs">Findings</h2>
        {(s.findings ?? []).length === 0 ? <p className="muted">None confirmed.</p> : (
          <table>
            <thead><tr><th>Finding</th><th>Broken promise</th><th>Severity</th><th>Run</th><th>Rules</th></tr></thead>
            <tbody>{s.findings!.map((f) => (
              <tr key={f.id}><td>{f.id}</td><td><code>{f.invariant}</code></td><td className="s-VIOLATION">{f.severity}</td>
                <td><Link href={"/runs/" + f.run}>{f.run}</Link></td><td>v{f.ruleVersion}</td></tr>
            ))}</tbody>
          </table>
        )}
        <h3 style={{ marginTop: 24 }}>Recent runs</h3>
        <table>
          <thead><tr><th>Run</th><th>Verdict</th><th>Rules</th><th>Suite</th><th>Block</th></tr></thead>
          <tbody>{(s.runs ?? []).map((r) => (
            <tr key={r.id}><td><Link href={"/runs/" + r.id}>{r.id}</Link></td><td className={"status s-" + r.verdict}>{r.verdict}</td>
              <td>v{r.ruleVersion}</td><td>v{r.suiteVersion}</td><td>{r.height}</td></tr>
          ))}</tbody>
        </table>

        <h2 id="audit">Live audit</h2>
        <p className="small muted">The production ledger, read through the realm's own getter and replayed against the published rules. Free and read-only.</p>
        <pre className="box">{s.audit}</pre>

        <h2 id="timeline">Timeline</h2>
        <RecordChainCheck realm={path} records={s.records ?? []} total={s.recordCount ?? 0} />
        <table>
          <thead><tr><th>#</th><th>Block</th><th>Kind</th><th>Ref</th><th>Hash</th></tr></thead>
          <tbody>{(s.records ?? []).map((r) => (
            <tr key={r.seq}><td>{r.seq}</td><td>{r.height}</td><td><code>{r.kind}</code></td>
              <td className="small">{r.ref.replace(/\b[0-9a-f]{64}\b/g, (h) => h.slice(0, 6) + "…" + h.slice(-4))}</td>
              <td><code title={r.hash}>{r.hash.slice(0, 6)}…{r.hash.slice(-4)}</code></td></tr>
          ))}</tbody>
        </table>

        <h2 id="use">Check it from your realm</h2>
        <pre className="box">{`import "${config.stiles}"

if !stiles.IsVerified("${path}") {
\tpanic("NOT_VERIFIED: " + stiles.StatusOf("${path}"))
}`}</pre>
        <p className="small">Same page without a wallet or this app: <a href={gnowebUrl(config.stiles, "realm/" + path)}>gnoweb</a>.</p>
      </div>
    </main>
  );
}
