import Link from "next/link";
import { messageOf, realms, run } from "@/lib/gno";
import { config, gnowebUrl } from "@/lib/config";
import type { RealmListItem, RecordItem, RunView } from "@/lib/types";
import { describeRecord } from "@/lib/status";
import CodePanel from "@/components/CodePanel";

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
  let list: RealmListItem[] = [];
  let error = "";
  let featured: RunView | null = null;
  // Newest first by block, then by run number, across every realm.
  const runNum = (id: string) => Number(id.slice(4));
  try {
    list = (await realms()).realms; // the first page: enough to pick a featured run
    const runs = list.flatMap((s) => s.runs).sort((a, b) => b.height - a.height || runNum(b.id) - runNum(a.id));
    const pick = runs.find((r) => r.verdict === "VIOLATION") ?? runs[0];
    if (pick) featured = await run(pick.id);
  } catch (e) {
    error = messageOf(e);
  }
  const featuredRealm = featured ? list.find((s) => s.path === featured!.realm) : undefined;
  const events: RecordItem[] = (featuredRealm?.records ?? []).slice(0, 5);
  const verified = list.filter((s) => s.status === "VERIFIED").length;
  const violating = list.filter((s) => s.high > 0).length;
  const recordTotal = list.reduce((n, s) => n + s.recordCount, 0);
  const runTotal = list.reduce((n, s) => n + s.runCount, 0);
  const latestFinding = list
    .filter((s) => s.latestFinding)
    .map((s) => ({ f: s.latestFinding!, realm: s.path }))
    .sort((a, b) => b.f.confirmedAt - a.f.confirmedAt || runNum(b.f.id) - runNum(a.f.id))[0];

  return (
    <main>
      <section className="hero">
        <div className="wrap hero-grid">
          <div>
            {latestFinding ? (
              <Link href={"/findings/" + latestFinding.f.id} className="pill" style={{ display: "inline-flex", gap: 10, alignItems: "center" }}>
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
              <Link href="/realms" className="btn">See the realms</Link>
              <Link href="/verify" className="btn ghost">Check a realm</Link>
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

      <section className="section">
        <div className="wrap">
          <div className="eyebrow">Explore</div>
          <h2 className="h2" style={{ margin: "8px 0 18px" }}>Every record has its own page.</h2>
          <div className="grid3">
            <Link href="/realms" className="card stat">
              <span className="eyebrow" style={{ color: "var(--muted)" }}>Realms</span>
              <span className="num">{list.length}</span>
              <span className="muted small">{verified} verified · {violating} with confirmed violations</span>
              <span className="link-accent">See who kept their promises →</span>
            </Link>
            <Link href="/records" className="card stat">
              <span className="eyebrow" style={{ color: "var(--muted)" }}>Records</span>
              <span className="num">{recordTotal}</span>
              <span className="muted small">{runTotal} runs executed on-chain, hash-linked per realm</span>
              <span className="link-accent">Read the integrity log →</span>
            </Link>
            <Link href="/verify" className="card stat">
              <span className="eyebrow" style={{ color: "var(--muted)" }}>Verify</span>
              <span className="num">1 read</span>
              <span className="muted small">What <code>stiles.IsVerified(path)</code> answers, and what it covers</span>
              <span className="link-accent">Check a realm →</span>
            </Link>
          </div>
        </div>
      </section>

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
