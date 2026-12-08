import Link from "next/link";
import { realms, run, summary, ChainError } from "@/lib/gno";
import { config, gnowebUrl } from "@/lib/config";
import type { RecordItem, RunView, Summary } from "@/lib/types";
import { describeRecord, statusTone } from "@/lib/status";
import CodePanel from "@/components/CodePanel";
import RunBars from "@/components/RunBars";
import RecordRows from "@/components/RecordRows";

export const dynamic = "force-dynamic";

/** The short right-hand label of a record event. */
function eventMeta(r: RecordItem): string {
  if (r.kind === "SUCCESSOR") return shortPath(r.ref.split(" ")[0]);
  if (r.kind === "SUITE_PASS" || r.kind === "SUITE_FAIL") return r.ref;
  if (r.kind === "SUITE_ADD") return r.ref.slice(0, 8) + "…";
  return r.ref.split(" ")[0].slice(0, 18);
}

function shortPath(p: string) {
  return p.replace(/^gno\.land\/r\/[^/]+\//, "");
}

export default async function Home() {
  let summaries: Summary[] = [];
  let error = "";
  let featured: RunView | null = null;
  try {
    const list = await realms();
    summaries = await Promise.all(list.map((r) => summary(r.path)));
    const violating = summaries.flatMap((s) => (s.runs ?? []).filter((r) => r.verdict === "VIOLATION"));
    const anyRun = summaries.flatMap((s) => s.runs ?? []);
    const pick = violating[violating.length - 1] ?? anyRun[0];
    if (pick) featured = await run(pick.id);
  } catch (e) {
    error = (e as ChainError).message;
  }
  const featuredRealm = featured ? summaries.find((s) => s.path === featured!.realm) : undefined;
  const events: RecordItem[] = (featuredRealm?.records ?? []).slice(0, 5);
  const latest = summaries
    .flatMap((s) => (s.records ?? []).map((r) => ({ r, realm: s.path })))
    .sort((a, b) => b.r.height - a.r.height || b.r.seq - a.r.seq)
    .slice(0, 6);
  const latestFinding = summaries.flatMap((s) => (s.findings ?? []).map((f) => ({ f, realm: s.path }))).pop();

  return (
    <main>
      <section className="hero">
        <div className="wrap hero-grid">
          <div>
            {latestFinding ? (
              <Link href={"/runs/" + latestFinding.f.run} className="pill" style={{ display: "inline-flex", gap: 10, alignItems: "center" }}>
                <span className="tag bad">Latest finding</span>
                <span>{latestFinding.f.invariant} broken on {shortPath(latestFinding.realm)} →</span>
              </Link>
            ) : (
              <span className="eyebrow">Integrity protocol for Gno realms</span>
            )}
            <h1 className="display" style={{ marginTop: 22 }}>Realms make promises. The chain keeps score.</h1>
            <p className="lead" style={{ marginTop: 20 }}>
              A realm publishes its rules and the promises its logic keeps. Anyone can try to break them: the chain
              runs the attack inside a transaction, on a throwaway copy of the logic, and records who was right.
            </p>
            <div className="row" style={{ marginTop: 28 }}>
              <Link href="/verify" className="btn">Check a realm</Link>
              <Link href="/docs" className="btn ghost">Read the docs</Link>
            </div>
            <p className="mono small muted" style={{ marginTop: 22 }}>Stiles realm&nbsp;&nbsp;{config.stiles}</p>
          </div>

          <div>
            {error ? (
              <CodePanel label="RPC">
                <pre className="code"><span className="c"># {error}</span>{"\n"}<span className="c"># The same records are on gnoweb:</span>{"\n"}{gnowebUrl(config.stiles)}</pre>
              </CodePanel>
            ) : featured ? (
              <>
                <CodePanel tabs={["scenario"]} copy={featured.scenario}>
                  <pre className="code">
                    <span className="ln">1</span><span className="c"># {featured.id} on {shortPath(featured.realm)}, rules v{featured.ruleVersion}</span>{"\n"}
                    {featured.scenario.split(";").map((s, i) => (
                      <span key={i}><span className="ln">{i + 2}</span><span className="k">{s.trim().split(" ")[0]}</span> {s.trim().split(" ").slice(1).join(" ")}{"\n"}</span>
                    ))}
                  </pre>
                </CodePanel>
                <CodePanel
                  label="Verdict"
                  right={<span>block {featured.height}</span>}
                >
                  <pre className="code">
                    <span className={"vpill " + (featured.verdict === "PASS" ? "ok" : "bad")}>{featured.verdict}</span>{"\n"}
                    {"{"}{"\n"}
                    {"  "}<span className="k">"run"</span>: <span className="s">"{featured.id}"</span>,{"\n"}
                    {featured.verdict === "VIOLATION" && <>{"  "}<span className="k">"first_failure"</span>: <span className="s">"{featured.invariant} at step {featured.firstFailStep + 1}"</span>,{"\n"}</>}
                    {featured.verdict === "VIOLATION" && <>{"  "}<span className="k">"severity"</span>: <span className="s">"{featured.severity}"</span>,{"\n"}</>}
                    {"  "}<span className="k">"engine"</span>: <span className="s">"{featured.engine.replace(/^gno\.land\//, "")}"</span>,{"\n"}
                    {"  "}<span className="k">"evidence"</span>: <span className="s">"{featured.evidenceHash.slice(0, 10)}…"</span>{"\n"}
                    {"}"}
                  </pre>
                </CodePanel>
                <div className="panel">
                  <div className="panel-label">RECORDS · {shortPath(featured.realm)}</div>
                  <div className="events">
                    {events.map((r) => {
                      const d = describeRecord(r);
                      return (
                        <div key={r.seq} className="ev">
                          <span className="t">blk {r.height}</span>
                          <span className={"d " + (d.tone === "neutral" || d.tone === "super" ? "info" : d.tone)} />
                          <span>{r.kind.toLowerCase()}</span>
                          <span className="m">{eventMeta(r)}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <CodePanel label="scenario">
                <pre className="code"><span className="c"># No runs yet. Open a realm and simulate one, for free.</span></pre>
              </CodePanel>
            )}
          </div>
        </div>
      </section>

      <section className="section" id="realms">
        <div className="wrap">
          <div className="section-head">
            <div>
              <div className="eyebrow">Registered realms</div>
              <h2 className="h2" style={{ marginTop: 8 }}>Who kept their promises.</h2>
            </div>
            <div className="legend"><span><i style={{ background: "var(--ok-bar)" }} />Pass</span><span><i style={{ background: "var(--bad-bar)" }} />Violation</span><span><i style={{ background: "var(--line)" }} />No run</span></div>
          </div>
          {summaries.length === 0 ? (
            <div className="card card-pad muted">No realms yet. A realm registers itself from its own code with <code>stiles.Register</code>.</div>
          ) : (
            <div className="card rows">
              {summaries.map((s) => (
                <div key={s.path} className="svc">
                  <div className="svc-head">
                    <Link href={"/r/" + s.path}>{s.path}</Link>
                    <span className="meta">
                      <span>rules v{s.activeVersion} · suite {s.suite?.length ?? 0} · findings {s.findings?.length ?? 0}</span>
                      <span className={"tag " + statusTone[s.status]}>{s.status.replace(/_/g, " ")}</span>
                    </span>
                  </div>
                  <RunBars runs={s.runs ?? []} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {latest.length > 0 && (
        <section className="section">
          <div className="wrap">
            <div className="section-head">
              <div>
                <div className="eyebrow">Integrity records</div>
                <h2 className="h2" style={{ marginTop: 8 }}>What the chain recorded lately.</h2>
              </div>
              <a className="link-accent" href={gnowebUrl(config.stiles)}>Same records on gnoweb →</a>
            </div>
            <RecordRows records={latest.map((x) => x.r)} realms={latest.map((x) => shortPath(x.realm))} />
          </div>
        </section>
      )}

      <section className="section">
        <div className="wrap">
          <div className="cta">
            <div>
              <div className="eyebrow">For integrators</div>
              <h3 style={{ marginTop: 12 }}>Check a verdict before you route value to a realm.</h3>
              <p style={{ color: "var(--panel-muted)", marginTop: 12 }}>One non-crossing read, free for your realm and through qeval.</p>
              <Link href="/docs" className="btn accent" style={{ marginTop: 14 }}>Integration guide</Link>
            </div>
            <pre className="code" style={{ background: "#1f2228", borderRadius: 8, border: "1px solid var(--panel-line)" }}>
              <span className="k">import</span> <span className="s">"{config.stiles}"</span>{"\n\n"}
              <span className="k">if</span> !stiles.IsVerified(target) {"{"}{"\n"}
              {"  "}panic(<span className="s">"NOT_VERIFIED: "</span> + stiles.StatusOf(target)){"\n"}
              {"}"}
            </pre>
          </div>
        </div>
      </section>
    </main>
  );
}
