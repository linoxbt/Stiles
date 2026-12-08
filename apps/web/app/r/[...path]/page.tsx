import Link from "next/link";
import { summary, ChainError } from "@/lib/gno";
import { config, gnowebUrl } from "@/lib/config";
import { statusTone, verdictTone } from "@/lib/status";
import StatusBanner from "@/components/StatusBanner";
import ScenarioComposer from "@/components/ScenarioComposer";
import SignAction from "@/components/SignAction";
import RecordRows from "@/components/RecordRows";
import RunBars from "@/components/RunBars";
import CodePanel from "@/components/CodePanel";
import { RecordChainCheck } from "@/components/ChainCheck";

export const dynamic = "force-dynamic";

function describe(rules: string): string[] {
  return rules.split(";").map((e) => e.trim()).filter(Boolean).map((e) => {
    const [name, value] = e.split("=");
    if (name === "cap") return `At most ${value} points per patron.`;
    const [pts, ...flags] = value.split("/");
    let s = `${name[0].toUpperCase() + name.slice(1)} earns ${pts} points`;
    for (const f of flags) {
      if (f === "unique") s += ", once per nonce";
      else if (f.startsWith("cd")) s += `, at most once every ${f.slice(2)} blocks`;
    }
    return s + ".";
  });
}

const sevTone = (s: string) => (s === "Critical" || s === "High" ? "bad" : s === "Medium" ? "warn" : "neutral");

export default async function RealmPage({ params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.map(decodeURIComponent).join("/");
  let s;
  try { s = await summary(path); } catch (e) {
    return (
      <main className="wrap page-head">
        <div className="eyebrow">Realm record</div>
        <h1 className="title" style={{ marginTop: 10 }}><code>{path}</code></h1>
        <p className="error">{(e as ChainError).message}</p>
        <p>gnoweb fallback: <a href={gnowebUrl(config.stiles, "realm/" + path)}>{gnowebUrl(config.stiles, "realm/" + path)}</a></p>
      </main>
    );
  }
  if (s.status === "UNREGISTERED") {
    return (
      <main className="wrap page-head">
        <div className="eyebrow">Realm record</div>
        <h1 className="title" style={{ margin: "10px 0 24px" }}><code style={{ fontSize: "0.7em" }}>{path}</code></h1>
        <StatusBanner status={s.status} scope={s.scope} />
        <p className="small" style={{ marginTop: 16 }}>A realm registers itself by calling <code>stiles.Register</code> from its own code, so nobody can register someone else's realm. <Link className="link-accent" href="/docs#be-verified">How to integrate →</Link></p>
      </main>
    );
  }
  const name = path.replace(/^gno\.land\/r\/[^/]+\//, "");
  const invIds = (s.promises ?? []).map((p) => p.id);
  const examples = (s.suite ?? []).slice(0, 6).map((e) => ({ text: e.text, class: e.class }));
  const blocksLeft = s.pending ? s.pending.activateAt - (s.height ?? 0) : 0;

  return (
    <main>
      <div className="page-head">
        <div className="wrap">
          <div className="eyebrow">Realm record · rules v{s.activeVersion} · suite v{s.suiteVersion}</div>
          <h1 className="title" style={{ margin: "10px 0 6px" }}>{name}</h1>
          <p className="mono small muted" style={{ margin: "0 0 24px" }}>{path}</p>
          <StatusBanner status={s.status} scope={s.scope} flags={s.flags}
            side={<span className="mono small">block {s.height}</span>} />
        </div>
      </div>

      <div className="wrap docs" style={{ paddingTop: 40 }}>
        <aside className="side">
          <div className="group">Record</div>
          <a href="#about">Engine &amp; harness</a><a href="#rules">Rules</a><a href="#promises">Promises</a>
          <div className="group">Tests</div>
          <a href="#suite">Suite</a><a href="#try">Try to break it</a>
          <div className="group">Evidence</div>
          <a href="#findings">Findings</a><a href="#runs">Runs</a><a href="#audit">Live audit</a><a href="#timeline">Timeline</a>
          <div className="group">Use</div>
          <a href="#use">Check it from your realm</a>
          <a href={gnowebUrl(config.stiles, "realm/" + path)}>Open on gnoweb ↗</a>
        </aside>

        <div>
          <section id="about">
            <div className="card card-pad">
              <dl className="kv">
                <dt>Engine</dt><dd><code>{s.engine}</code></dd>
                <dt>Harness</dt><dd><code>{s.harness}</code> <span className="muted small">the test adapter: public and immutable, named in every record</span></dd>
                <dt>Admin</dt><dd><code>{s.admin}</code></dd>
                <dt>Registered</dt><dd>block {s.registeredAt}; rule changes wait {s.minDelay} blocks</dd>
                {s.prev && <><dt>Predecessor</dt><dd><Link href={"/r/" + s.prev}><code>{s.prev}</code></Link></dd></>}
                {s.next && <><dt>Successor</dt><dd><Link href={"/r/" + s.next}><code>{s.next}</code></Link></dd></>}
              </dl>
            </div>
          </section>

          <section className="section" id="rules">
            <div className="eyebrow">Rulebook</div>
            <h2 className="h2" style={{ margin: "8px 0 14px" }}>Rules v{s.activeVersion}</h2>
            {describe(s.rules ?? "").map((d) => <p key={d} style={{ margin: "4px 0" }}>{d}</p>)}
            <p className="small muted">Published text <code>{s.rules}</code></p>
            {s.pending && (
              <div className={"banner st-warn"} style={{ marginTop: 18, display: "block" }}>
                <div className="row"><span className="dot" /><span className="word">Rules v{s.pending.version} pending</span>
                  <span className="mono small" style={{ marginLeft: "auto" }}>activates at block {s.pending.activateAt} · in {blocksLeft} blocks</span></div>
                <div className="diff" style={{ marginTop: 12, color: "var(--ink)" }}>
                  {s.pending.diff.map((d) => { const [f, c] = d.split(/ (.+)/); return [<span key={d + "f"}>{f}</span>, <span key={d + "c"}>{c}</span>]; })}
                </div>
              </div>
            )}
            <div className="card scroll" style={{ marginTop: 18 }}>
              <table className="table">
                <thead><tr><th>Version</th><th>Rules</th><th>Proposed</th><th>Activates</th><th>State</th></tr></thead>
                <tbody>{(s.versions ?? []).map((v) => (
                  <tr key={v.version}><td className="mono">v{v.version}</td><td><code>{v.text}</code></td><td className="mono">{v.proposedAt}</td><td className="mono">{v.activateAt}</td>
                    <td><span className={"tag " + (v.state === "active" ? "ok" : v.state === "pending" ? "warn" : "")}>{v.state}</span></td></tr>
                ))}</tbody>
              </table>
            </div>
          </section>

          <section className="section" id="promises">
            <div className="eyebrow">Promises</div>
            <h2 className="h2" style={{ margin: "8px 0 6px" }}>Checked after every step of every run.</h2>
            <p className="muted" style={{ marginTop: 0 }}>A broken High or Critical promise is a permanent finding against this engine.</p>
            <div className="grid3" style={{ marginTop: 16 }}>
              {(s.promises ?? []).map((p) => (
                <div key={p.id} className="card card-link">
                  <span className={"tag " + sevTone(p.severity)} style={{ alignSelf: "flex-start" }}>{p.severity}</span>
                  <span className="h3">{p.id}</span>
                  <span className="muted small">{p.desc}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="section" id="suite">
            <div className="section-head">
              <div>
                <div className="eyebrow">Suite v{s.suiteVersion}</div>
                <h2 className="h2" style={{ marginTop: 8 }}>The attacks it must survive.</h2>
              </div>
            </div>
            <div className="card rows">
              {(s.suite ?? []).map((e, i) => (
                <div key={e.hash} className="entry">
                  <div className="when"><span className="tag">{e.class}</span><span className="date">scenario {i + 1}</span></div>
                  <div><code>{e.text}</code></div>
                  {e.run ? <Link href={"/runs/" + e.run} className={"tag " + verdictTone(e.verdict)} style={{ textDecoration: "none" }}>{e.verdict} · {e.run}</Link>
                    : <span className="tag">not run under v{s.activeVersion}</span>}
                </div>
              ))}
            </div>
            {(s.suite ?? []).length > 0 && <div style={{ marginTop: 16 }}><SignAction label="Run the suite on-chain" pkgPath={config.stiles} func="RunSuite" args={[path]} /></div>}
          </section>

          <section className="section" id="try">
            <div className="eyebrow">Challenge</div>
            <h2 className="h2" style={{ margin: "8px 0 6px" }}>Try to break a promise.</h2>
            <p className="muted" style={{ marginTop: 0 }}>Simulate for free first. Run it on-chain to make the chain record the verdict, whoever you are.</p>
            <ScenarioComposer path={path} examples={examples} invariants={invIds} />
          </section>

          <section className="section" id="findings">
            <div className="eyebrow">Findings</div>
            <h2 className="h2" style={{ margin: "8px 0 16px" }}>{(s.findings ?? []).length === 0 ? "No promise broken yet." : "Promises the chain saw broken."}</h2>
            {(s.findings ?? []).length > 0 && (
              <div className="card rows">
                {s.findings!.map((f) => (
                  <Link key={f.id} href={"/runs/" + f.run} className="entry">
                    <div className="when"><span className={"tag " + sevTone(f.severity)}>{f.severity}</span><span className="date">{f.id}</span></div>
                    <div><span className="h3" style={{ fontSize: 17 }}>{f.invariant} broken</span><div className="desc">Confirmed by {f.run} under rules v{f.ruleVersion}. Permanent: the engine is immutable.</div></div>
                    <span className="link-accent">Evidence →</span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="section" id="runs">
            <div className="section-head">
              <div>
                <div className="eyebrow">Runs</div>
                <h2 className="h2" style={{ marginTop: 8 }}>Executed inside transactions.</h2>
              </div>
            </div>
            <div className="card svc"><RunBars runs={s.runs ?? []} /></div>
            <div className="card rows" style={{ marginTop: 12 }}>
              {(s.runs ?? []).map((r) => (
                <Link key={r.id} href={"/runs/" + r.id} className="entry">
                  <div className="when"><span className={"tag " + verdictTone(r.verdict)}>{r.verdict}</span><span className="date">block {r.height}</span></div>
                  <div><span className="ref">{r.id}</span><span className="muted small">rules v{r.ruleVersion} · suite v{r.suiteVersion}</span></div>
                  <span className="link-accent">Trace →</span>
                </Link>
              ))}
            </div>
          </section>

          <section className="section" id="audit">
            <div className="eyebrow">Live audit</div>
            <h2 className="h2" style={{ margin: "8px 0 6px" }}>Production, replayed against the published rules.</h2>
            <p className="muted" style={{ marginTop: 0 }}>Read through the realm's own ledger getter. Free and read-only.</p>
            <CodePanel label="AuditLive" copy={`gnokey query vm/qeval -remote ${config.rpc} -data '${config.stiles}.AuditLive(\`${path}\`, 0, 200)'`}>
              <pre className="code">{(s.audit ?? "").split("\n").map((l, i) => (
                <span key={i}>{i === 0 ? <span className={l.includes("no mismatches") ? "" : "s"}>{l}</span> : <span className="s">{l}</span>}{"\n"}</span>
              ))}</pre>
            </CodePanel>
          </section>

          <section className="section" id="timeline">
            <div className="eyebrow">Timeline · {s.recordCount} records</div>
            <h2 className="h2" style={{ margin: "8px 0 6px" }}>Append-only and hash-linked.</h2>
            <RecordChainCheck realm={path} records={s.records ?? []} total={s.recordCount ?? 0} />
            <div style={{ marginTop: 12 }}><RecordRows records={s.records ?? []} /></div>
          </section>

          <section className="section" id="use">
            <div className="eyebrow">Integrate</div>
            <h2 className="h2" style={{ margin: "8px 0 16px" }}>Check it from your realm.</h2>
            <CodePanel tabs={["gno"]} copy={`if !stiles.IsVerified("${path}") {\n\tpanic("NOT_VERIFIED: " + stiles.StatusOf("${path}"))\n}`}>
              <pre className="code">
                <span className="k">import</span> <span className="s">"{config.stiles}"</span>{"\n\n"}
                <span className="k">if</span> !stiles.IsVerified(<span className="s">"{path}"</span>) {"{"}{"\n"}
                {"  "}panic(<span className="s">"NOT_VERIFIED: "</span> + stiles.StatusOf(<span className="s">"{path}"</span>)){"\n"}
                {"}"}
              </pre>
            </CodePanel>
            <p className="small muted" style={{ marginTop: 12 }}>Today that returns <span className={"tag " + statusTone[s.status]}>{s.status}</span>.</p>
          </section>
        </div>
      </div>
    </main>
  );
}
