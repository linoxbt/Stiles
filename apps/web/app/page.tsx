import Link from "next/link";
import { messageOf, promises, realms, run } from "@/lib/gno";
import { config, gnowebUrl } from "@/lib/config";
import type { Promise_, RealmListItem, RunItem, RunView } from "@/lib/types";
import { statusHeadline, statusTone } from "@/lib/status";
import SiteFooter from "@/components/SiteFooter";
import Topbar from "@/components/Topbar";

export const dynamic = "force-dynamic";

const shortPath = (p: string) => p.replace(/^gno\.land\/r\/[^/]+\//, "");
const runNum = (id: string) => Number(id.slice(4));

type Row = RunItem & { realm: string };

export default async function Home() {
  let list: RealmListItem[] = [];
  let realmTotal = 0;
  let error = "";
  let featured: RunView | null = null;
  let featuredPromises: Promise_[] = [];
  try {
    const page = await realms(); // the first page: enough to pick a featured run
    list = page.realms;
    realmTotal = page.total;
    const all = list
      .flatMap((s) => s.runs.map((r) => ({ ...r, realm: s.path })))
      .sort((a, b) => b.height - a.height || runNum(b.id) - runNum(a.id));
    const pick = all.find((r) => r.verdict === "VIOLATION") ?? all[0];
    if (pick) {
      // The run and its realm's promises are read together. If the run alone
      // fails, the rest of the page still shows.
      const [r, p] = await Promise.all([
        run(pick.id).catch(() => null),
        promises(pick.realm).catch(() => ({ promises: [], error: "" })),
      ]);
      featured = r;
      featuredPromises = r ? p.promises : [];
      if (!r) error = "The latest run (" + pick.id + ") didn't load. Refresh to try again.";
    }
  } catch (e) {
    error = messageOf(e);
  }

  const verified = list.filter((s) => s.status === "VERIFIED").length;
  // Every realm with a High or Critical finding on record, including versions a
  // successor has since replaced (their status reads SUPERSEDED, not VIOLATION).
  const violating = list.filter((s) => s.status === "VIOLATION_CONFIRMED" || s.high > 0).length;
  const replaced = list.filter((s) => s.status === "SUPERSEDED" && s.high > 0).length;
  const partial = realmTotal > list.length;
  const recordTotal = list.reduce((n, s) => n + s.recordCount, 0);
  const runTotal = list.reduce((n, s) => n + s.runCount, 0);
  const findingTotal = list.reduce((n, s) => n + s.findings, 0);
  const rows: Row[] = list
    .flatMap((s) => s.runs.map((r) => ({ ...r, realm: s.path })))
    .sort((a, b) => b.height - a.height || runNum(b.id) - runNum(a.id))
    .slice(0, 6);
  const latestFinding = list
    .filter((s) => s.latestFinding)
    .map((s) => ({ f: s.latestFinding!, realm: s.path }))
    .sort((a, b) => b.f.confirmedAt - a.f.confirmedAt || runNum(b.f.id) - runNum(a.f.id))[0];
  // The fix that closed it: the successor link recorded on the broken realm, if any.
  const closedAt = latestFinding
    ? list.find((s) => s.path === latestFinding.realm)?.records.find((r) => r.kind === "SUCCESSOR")?.height
    : undefined;

  const broken = new Set((featured?.failed ?? "").split(",").filter(Boolean));
  const pins = featuredPromises.slice(0, 6);
  const kept = featuredPromises.filter((p) => !broken.has(p.id)).length;

  return (
    <>
    <Topbar variant="landing" />
    <main>
      {/* 1. Hero: the sweep */}
      <section className="hero">
        <div className="wrap hero-grid">
          <div>
            <span className="eyebrow">Integrity protocol for Gno realms</span>
            <h1 className="display" style={{ marginTop: 22 }}>
              Realms make promises. The chain <span className="u-bad">tests</span> them.
            </h1>
            <p className="lead" style={{ marginTop: 22 }}>
              A realm publishes its rules and the promises its logic keeps. Anyone can try to break them: the chain runs
              the attempt inside a transaction, on a throwaway copy of the logic, and records who was right.
            </p>
            <div className="row" style={{ marginTop: 30 }}>
              <Link href="/realms" className="btn">Run a test</Link>
              <Link href="/verify" className="btn ghost">Check a realm</Link>
            </div>
            <p className="label" style={{ marginTop: 26 }}>
              {runTotal} runs · {findingTotal} findings · {recordTotal} records on {config.chainId}
            </p>
          </div>

          <div className="sweep" aria-label="The latest run against a realm's promises">
            <div className="beam" aria-hidden="true" />
            {error ? (
              <div className="card card-pad scorecard" style={{ left: 24, right: 24, width: "auto" }}>
                <div className="eyebrow">Can't read the chain</div>
                <p className="small muted" style={{ marginTop: 10 }}>{error}</p>
                <a className="link-accent small" href={gnowebUrl(config.stiles)} target="_blank" rel="noreferrer">Read the records on gnoweb ↗</a>
              </div>
            ) : featured ? (
              <>
                <div className="pins">
                  {pins.map((p) => {
                    const bad = broken.has(p.id);
                    return (
                      <Link key={p.id} href={"/runs/" + featured!.id} className={"pin" + (bad ? "" : " ok")}>
                        <span className="ring" aria-hidden="true" />
                        <span className="callout">
                          <span className="k"><b>{p.id}</b> · {p.severity} · {bad ? "broken" : "kept"}</span>
                          <span className="v" style={{ display: "block" }}>{p.desc}</span>
                        </span>
                      </Link>
                    );
                  })}
                </div>
                <Link href={"/runs/" + featured.id} className="card scorecard" style={{ textDecoration: "none", color: "inherit" }}>
                  <div className="row" style={{ justifyContent: "space-between" }}>
                    <span className="label">{featured.id} · block {featured.height}</span>
                    <span className={"tag " + (featured.verdict === "PASS" ? "ok" : "bad")}>{featured.verdict}</span>
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <span className="big">{kept}</span>
                    <span className="of">/ {featuredPromises.length} promises kept</span>
                  </div>
                  <div className={"meter" + (broken.size ? " bad" : "")} style={{ marginTop: 12 }}>
                    <i style={{ width: (featuredPromises.length ? (kept / featuredPromises.length) * 100 : 0) + "%" }} />
                  </div>
                  <p className="small muted" style={{ marginTop: 10 }}>
                    {shortPath(featured.realm)}, rules v{featured.ruleVersion}
                    {broken.size ? <> · first broken at step {featured.firstFailStep + 1}</> : null}
                  </p>
                </Link>
              </>
            ) : (
              <div className="card card-pad scorecard">
                <div className="eyebrow plain">No runs yet</div>
                <p className="small muted" style={{ marginTop: 10 }}>Open a realm and simulate a scenario, for free.</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. Live state */}
      <section className="section">
        <div className="wrap">
          <div className="section-head">
            <div>
              <span className="eyebrow">Live on {config.chainId}</span>
              <h2 className="h2" style={{ marginTop: 14 }}>Every verdict is a <span className="u-ok">read</span>, not a claim.</h2>
            </div>
            <Link href="/realms" className="btn ghost small">All realms</Link>
          </div>
          <div className="grid4" style={{ marginTop: 28 }}>
            <Link href="/realms" className="card card-pad card-link">
              <span className="label">Realms registered</span>
              <span className="stat-num">{realmTotal}</span>
              <div className="meter" style={{ marginTop: 10 }}><i style={{ width: list.length ? (verified / list.length) * 100 + "%" : "0%" }} /></div>
              <span className="small muted">{verified} verified right now{partial ? ` among the first ${list.length}` : ""}</span>
            </Link>
            <Link href="/realms" className="card card-pad card-link">
              <span className="label">Violations on record</span>
              <span className="stat-num">{violating}</span>
              <div className="meter bad" style={{ marginTop: 10 }}><i style={{ width: list.length ? (violating / list.length) * 100 + "%" : "0%" }} /></div>
              <span className="small muted">realms with a High or Critical finding{replaced ? `, ${replaced} since replaced by a successor` : ""}</span>
            </Link>
            <Link href="/records" className="card card-pad card-link">
              <span className="label">Runs executed</span>
              <span className="stat-num">{runTotal}</span>
              <span className="small muted">each one inside a transaction, with an evidence hash</span>
            </Link>
            <Link href="/records" className="card card-pad card-link">
              <span className="label">Records</span>
              <span className="stat-num">{recordTotal}</span>
              <span className="small muted">hash-linked per realm, append-only</span>
            </Link>
          </div>
          {list.length > 0 && (
            <div className="card" style={{ marginTop: 18 }}>
              <div className="rows">
                {list.slice(0, 6).map((s) => (
                  <Link key={s.path} href={"/r/" + s.path} className="entry" style={{ textDecoration: "none", color: "inherit" }}>
                    <span className={"tag " + statusTone[s.status]}>{statusHeadline[s.status]}</span>
                    <span className="mono">{shortPath(s.path)}</span>
                    <span className="small muted">{s.rules ? "rules v" + s.rules : ""} · {s.suite} scenarios · {s.findings} findings</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 3. One finding, start to finish */}
      <section className="section band">
        <div className="wrap split">
          <div>
            <span className="eyebrow">How a finding closes</span>
            {latestFinding ? (
              <h2 className="h2" style={{ marginTop: 14 }}>
                Broken at block {latestFinding.f.confirmedAt}.{" "}
                {closedAt ? <>Replaced at block <span className="u-ok">{closedAt}</span>.</> : <>On the <span className="u-bad">record</span> for good.</>}
              </h2>
            ) : (
              <h2 className="h2" style={{ marginTop: 14 }}>Broken in a transaction. <span className="u-bad">Recorded</span> in the same one.</h2>
            )}
            <p className="lead" style={{ marginTop: 16 }}>
              Nobody reviews a finding. The chain executed the scenario, the promise failed, and the record says so. A fix
              ships as a new realm that inherits the attack as a regression test.
            </p>
            <ul className="checks">
              <li><span>Scenarios run on a fresh copy of the realm's logic, never on live state</span></li>
              <li><span>Each run is stored with its rules version, suite version and evidence hash</span></li>
              <li><span>Integrators check <code>stiles.IsVerified(path)</code> before moving value</span></li>
            </ul>
          </div>
          <div className="card">
            <div className="panel-head" style={{ background: "transparent", color: "var(--ink)", borderBottom: "1px solid var(--line)" }}>
              <span className="label">Latest runs</span>
              <span className="right"><span className="chip live">{config.chainId}</span></span>
            </div>
            <div className="scroll">
              <table className="table nowrap">
                <thead>
                  <tr><th>Block</th><th>Run</th><th>Realm</th><th>Rules</th><th>Verdict</th></tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr><td colSpan={5} className="muted">{error ? "Can't read the chain right now." : "No runs yet."}</td></tr>
                  )}
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td className="mono">{r.height}</td>
                      <td><Link href={"/runs/" + r.id} className="link-accent mono">{r.id}</Link></td>
                      <td className="mono">{shortPath(r.realm)}</td>
                      <td className="mono">v{r.ruleVersion}</td>
                      <td><span className={"tag " + (r.verdict === "PASS" ? "ok" : r.verdict === "VIOLATION" ? "bad" : "neutral")}>{r.verdict}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Coverage */}
      <section className="section">
        <div className="wrap split" style={{ alignItems: "start" }}>
          <div>
            <span className="eyebrow">What Stiles covers</span>
            <h2 className="h2" style={{ marginTop: 14 }}>Four things on chain. <span className="u-bad">Nothing</span> off it.</h2>
            <p className="lead" style={{ marginTop: 16 }}>
              Stiles never says a realm is safe. It says what was tested, under which rules, and what happened.
            </p>
          </div>
          <div className="numbered">
            <div><span className="n">01</span><span className="h">Rules</span><span className="d">Versioned, time-locked</span></div>
            <div><span className="n">02</span><span className="h">Promises</span><span className="d">Invariants with severity</span></div>
            <div><span className="n">03</span><span className="h">Runs</span><span className="d">Executed in a transaction</span></div>
            <div><span className="n">04</span><span className="h">Findings</span><span className="d">Confirmed by the chain</span></div>
          </div>
        </div>
      </section>

      {/* 5. Two endings */}
      <section className="section dark">
        <div className="wrap">
          <span className="eyebrow">One bug, two endings</span>
          <h2 className="h2" style={{ marginTop: 14, maxWidth: 820 }}>The same broken promise, with and without a public record.</h2>
          <div style={{ marginTop: 36 }}>
            <div className="timeline">
              <div className="th"><h3>Without Stiles</h3><span className="tag bad">Value lost</span></div>
              <div className="steps">
                <div className="step"><span className="o" /><div className="when">Day 0</div><div className="what">A realm ships</div><div className="why">Its docs say balances can't go negative.</div></div>
                <div className="step"><span className="o" /><div className="when">Day 9</div><div className="what">An attacker finds the hole</div><div className="why">Nobody else knows yet.</div></div>
                <div className="step"><span className="o" /><div className="when">Day 9</div><div className="what">A vault routes value in</div><div className="why">It trusted the docs.</div></div>
                <div className="step"><span className="o" /><div className="when">Day 10</div><div className="what">Funds drained</div><div className="why">The fix comes after the loss.</div></div>
                <div className="step"><span className="o" /><div className="when">Day 12</div><div className="what">A blog post</div><div className="why">Off chain, unverifiable.</div></div>
              </div>
            </div>
            <div className="timeline good">
              <div className="th"><h3>With Stiles</h3><span className="tag ok">Contained</span></div>
              <div className="steps">
                <div className="step"><span className="o" /><div className="when">Block A</div><div className="what">Someone files the attack</div><div className="why">A scenario, run by the chain itself.</div></div>
                <div className="step"><span className="o" /><div className="when">Block A</div><div className="what">Violation confirmed</div><div className="why">The finding is on the record at once.</div></div>
                <div className="step ok"><span className="o" /><div className="when">Block A+1</div><div className="what">The vault refuses it</div><div className="why">One read: IsVerified is false.</div></div>
                <div className="step ok"><span className="o" /><div className="when">Block B</div><div className="what">v2 replaces v1</div><div className="why">The attack becomes its regression test.</div></div>
                <div className="step ok"><span className="o" /><div className="when">Block B+1</div><div className="what">v2 verified</div><div className="why">The vault accepts the fixed realm.</div></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Integrators */}
      <section className="section">
        <div className="wrap">
          <div className="cta">
            <div>
              <span className="eyebrow">For integrators</span>
              <h3 style={{ marginTop: 14 }}>Check a verdict before you route value to a realm.</h3>
              <p style={{ color: "var(--panel-muted)", marginTop: 14 }}>One non-crossing read, free in your realm and through qeval.</p>
              <div className="row" style={{ marginTop: 22 }}>
                <Link href="/docs/consume" className="btn accent">Integration guide</Link>
                <Link href="/docs/integrate" className="btn ghost">Get verified</Link>
              </div>
            </div>
            <pre className="code" style={{ background: "#1a1d1b", borderRadius: 10, border: "1px solid var(--panel-line)" }}>
              <span className="k">import</span> <span className="s">"{config.stiles}"</span>{"\n\n"}
              <span className="k">if</span> !stiles.IsVerified(target) {"{"}{"\n"}
              {"  "}panic(<span className="s">"NOT_VERIFIED: "</span> + stiles.StatusOf(target)){"\n"}
              {"}"}
            </pre>
          </div>
        </div>
      </section>

      {/* 7. FAQ */}
      <section className="section">
        <div className="wrap split" style={{ alignItems: "start" }}>
          <div>
            <span className="eyebrow">Questions</span>
            <h2 className="h2" style={{ marginTop: 14 }}>What a verdict <span className="u-bad">means</span>.</h2>
          </div>
          <div className="faq">
            <details open>
              <summary><span className="n">01</span>Does Verified mean a realm is safe?</summary>
              <p>No. It means every scenario in the realm's suite passed under its active rules, and no High or Critical finding exists. Stiles records what was tested; it never certifies what wasn't.</p>
            </details>
            <details>
              <summary><span className="n">02</span>Who can file an attack?</summary>
              <p>Anyone. Simulating a scenario is a free read; running it is a transaction. If a promise breaks, the finding is recorded in the same transaction, with no reviewer in between.</p>
            </details>
            <details>
              <summary><span className="n">03</span>Can a realm change its rules to escape a finding?</summary>
              <p>Rule changes are time-locked and public. When new rules activate, the realm turns Outdated until its suite passes again, and its findings stay on the record.</p>
            </details>
            <details>
              <summary><span className="n">04</span>What happens to a broken realm?</summary>
              <p>It keeps its Violation confirmed status. A fixed version registers as its successor, inherits the attack as a regression test, and the old one is marked Superseded.</p>
            </details>
          </div>
        </div>
      </section>

    </main>
    <SiteFooter />
    </>
  );
}
