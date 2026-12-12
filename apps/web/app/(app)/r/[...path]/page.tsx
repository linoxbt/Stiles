import Link from "next/link";
import { notFound } from "next/navigation";
import { PATH_RE, REALM_PAGES } from "@/lib/ids";
import { auditLive, freshnessOf, messageOf, promises, records, summary } from "@/lib/gno";
import { config, gnowebUrl } from "@/lib/config";
import { gnoQuoted, shellQuote } from "@/lib/qeval";
import type { Promises, RecordPage, Summary } from "@/lib/types";
import { statusHeadline, statusTone, verdictTone } from "@/lib/status";
import StatusBanner from "@/components/StatusBanner";
import ScenarioComposer from "@/components/ScenarioComposer";
import SuiteRunner from "@/components/SuiteRunner";
import SignAction from "@/components/SignAction";
import RecordRows from "@/components/RecordRows";
import RunBars from "@/components/RunBars";
import CodePanel from "@/components/CodePanel";
import SideNav from "@/components/SideNav";
import { RecordChainCheck } from "@/components/ChainCheck";
import AutoRefresh from "@/components/AutoRefresh";
import AdminForms from "@/components/AdminForms";
import Freshness from "@/components/Freshness";

export const dynamic = "force-dynamic";

// A realm's record is split into independent pages: /r/<realm path> is the
// overview, and /r/<realm path>/-/<page> each section. The "-" separates the
// realm path (which has slashes) from the page name.
const PAGES = REALM_PAGES;
type Page = (typeof PAGES)[number] | "overview";

const TITLES: Record<Page, string> = {
  overview: "Overview", rules: "Rules", promises: "Promises", tests: "Tests", findings: "Findings",
  runs: "Runs", audit: "Live audit", timeline: "Timeline", integrate: "Check it from your realm", admin: "Admin actions",
};

function parse(segments: string[]): { path: string; page: Page } | null {
  const parts = segments.map(decodeURIComponent);
  const i = parts.indexOf("-");
  if (i < 0) return { path: parts.join("/"), page: "overview" };
  const page = parts[i + 1] as Page;
  if (!PAGES.includes(page as (typeof PAGES)[number]) || parts.length !== i + 2) return null;
  return { path: parts.slice(0, i).join("/"), page };
}

/** Optional data a page needs beyond the summary; each read fails on its own. */
/** The page of the timeline holding record n: pages run back from the newest, PAGE_SIZE each. */
function timelinePage(total: number, n: number): { start: number; end: number } {
  if (total < 1) return { start: 1, end: 1 };
  const k = Math.ceil((total - Math.min(Math.max(1, n), total) + 1) / PAGE_SIZE); // 1 = newest page
  const end = total - (k - 1) * PAGE_SIZE;
  return { start: Math.max(1, end - PAGE_SIZE + 1), end };
}

type Extra = { promises?: Promises | string; audit?: string; auditError?: string; page?: RecordPage | string; from?: number };
const PAGE_SIZE = 25;

export async function generateMetadata({ params }: { params: Promise<{ path: string[] }> }) {
  const parsed = parse((await params).path);
  if (!parsed) return { title: "Not found" };
  const name = parsed.path.replace(/^gno\.land\/r\/[^/]+\//, "");
  return { title: parsed.page === "overview" ? name : TITLES[parsed.page] + " · " + name };
}

const href = (path: string, page: Page) => "/r/" + path + (page === "overview" ? "" : "/-/" + page);
const sevTone = (s: string) => (s === "Critical" || s === "High" ? "bad" : s === "Medium" ? "warn" : "neutral");

export default async function RealmPage({ params, searchParams }: {
  params: Promise<{ path: string[] }>; searchParams: Promise<{ from?: string }>;
}) {
  const parsed = parse((await params).path);
  if (!parsed || !PATH_RE.test(parsed.path)) notFound();
  const { path, page } = parsed;
  const fromParam = Number((await searchParams).from);

  const wantsPromises = page === "overview" || page === "promises" || page === "tests";
  const [sum, prom, audit] = await Promise.allSettled([
    summary(path),
    wantsPromises ? promises(path) : Promise.resolve(undefined),
    page === "audit" ? auditLive(path) : Promise.resolve(undefined),
  ]);
  if (sum.status === "rejected") {
    return (
      <main className="wrap page-head">
        <div className="eyebrow">Realm record</div>
        <h1 className="title" style={{ marginTop: 10 }}><code style={{ fontSize: "0.6em" }}>{path}</code></h1>
        <p className="error" role="alert">{messageOf(sum.reason)}</p>
        <p>gnoweb fallback: <a href={gnowebUrl(config.stiles, "realm/" + path)}>{gnowebUrl(config.stiles, "realm/" + path)}</a></p>
      </main>
    );
  }
  const s: Summary = sum.value;
  const extra: Extra = {};
  if (wantsPromises) extra.promises = prom.status === "fulfilled" ? prom.value : messageOf(prom.reason);
  if (page === "audit") {
    if (audit.status === "fulfilled") extra.audit = audit.value;
    else extra.auditError = messageOf(audit.reason);
  }
  if (page === "timeline" && s.status !== "UNREGISTERED") {
    const total = s.recordCount ?? 0;
    // Pages are cut from the newest record back, 25 at a time, so they never
    // overlap; the oldest page holds the remainder. ?from=N shows N's page.
    const { start, end } = timelinePage(total, Number.isInteger(fromParam) ? fromParam : total);
    extra.from = start;
    try { extra.page = await records(path, start, Math.max(1, end - start + 1)); } catch (e) { extra.page = messageOf(e); }
  }
  if (s.status === "UNREGISTERED") {
    return (
      <main className="wrap page-head">
        <div className="eyebrow">Realm record</div>
        <h1 className="title" style={{ margin: "10px 0 24px" }}><code style={{ fontSize: "0.6em" }}>{path}</code></h1>
        <StatusBanner status={s.status} scope={s.scope} />
        <p className="small" style={{ marginTop: 16 }}>A realm registers itself by calling <code>stiles.Register</code> from its own code, so nobody can register someone else's realm. <Link className="link-accent" href="/docs/integrate">How to integrate →</Link></p>
      </main>
    );
  }

  const name = path.replace(/^gno\.land\/r\/[^/]+\//, "");
  const groups = [
    { label: "Realm", items: [{ key: "overview", label: "Overview", href: href(path, "overview") }] },
    { label: "Record", items: (["rules", "promises"] as Page[]).map((p) => ({ key: p, label: TITLES[p], href: href(path, p) })) },
    { label: "Tests", items: [{ key: "tests", label: "Suite & challenges", href: href(path, "tests") }] },
    { label: "Evidence", items: (["findings", "runs", "audit", "timeline"] as Page[]).map((p) => ({ key: p, label: TITLES[p], href: href(path, p) })) },
    { label: "Use", items: [{ key: "integrate", label: "Check it from your realm", href: href(path, "integrate") },
      { key: "admin", label: "Admin actions", href: href(path, "admin") },
      { key: "gnoweb", label: "Open on gnoweb", href: gnowebUrl(config.stiles, "realm/" + path), external: true }] },
  ];

  return (
    <main>
      <div className="page-head" style={{ paddingBottom: page === "overview" ? 40 : 28 }}>
        <div className="wrap">
          <div className="crumbs">
            <Link href="/realms">Realms</Link><span>/</span>
            {page === "overview" ? <span>{name}</span> : <><Link href={href(path, "overview")}>{name}</Link><span>/</span><span>{TITLES[page]}</span></>}
          </div>
          {page === "overview" ? (
            <>
              <h1 className="title" style={{ margin: "12px 0 6px" }}>{name}</h1>
              <p className="mono small muted" style={{ margin: "0 0 24px" }}>{path}</p>
              <StatusBanner status={s.status} scope={s.scope} flags={s.flags} side={<Freshness height={s.height} />} />
              {freshnessOf(s)?.stale && <Freshness f={freshnessOf(s)} height={s.height} />}
            </>
          ) : (
            <div className="row" style={{ marginTop: 12, justifyContent: "space-between" }}>
              <h1 className="title">{TITLES[page]}</h1>
              <span className="row" style={{ gap: 12 }}>
                <Freshness height={s.height} />
                <Link href={href(path, "overview")} className={"tag " + statusTone[s.status]} style={{ textDecoration: "none" }}>{name} · {statusHeadline[s.status]}</Link>
              </span>
            </div>
          )}
          {page !== "overview" && freshnessOf(s)?.stale && <Freshness f={freshnessOf(s)} height={s.height} />}
        </div>
      </div>

      <div className="wrap docs" style={{ paddingTop: 40 }}>
        <SideNav groups={groups} current={page} />
        <div>{renderPage(page, s, path, extra)}</div>
      </div>
    </main>
  );
}

function renderPage(page: Page, s: Summary, path: string, x: Extra) {
  switch (page) {
    case "overview": return <Overview s={s} path={path} x={x} />;
    case "rules": return <Rules s={s} />;
    case "promises": return <PromiseList s={s} x={x} />;
    case "tests": return <Tests s={s} path={path} x={x} />;
    case "findings": return <Findings s={s} />;
    case "runs": return <Runs s={s} />;
    case "audit": return <Audit s={s} path={path} x={x} />;
    case "timeline": return <Timeline s={s} path={path} x={x} />;
    case "integrate": return <Integrate s={s} path={path} />;
    case "admin": return <Admin s={s} path={path} />;
  }
}

/** Onyx makes a block about every 2.4 s (25 blocks took about 60 s). */
const eta = (blocks: number) => { const m = Math.round((blocks * 2.4) / 60); return m < 1 ? "under a minute" : m + " min"; };
const versionCount = (s: Summary) => s.versionCount ?? (s.versions ?? []).length;
const promiseList = (x: Extra) => (typeof x.promises === "object" ? x.promises.promises : []);
const promiseError = (x: Extra) => (typeof x.promises === "string" ? x.promises : x.promises?.error || "");

function Overview({ s, path, x }: { s: Summary; path: string; x: Extra }) {
  const suite = s.suite ?? [];
  const passed = suite.filter((e) => e.verdict === "PASS").length;
  const ran = suite.filter((e) => e.verdict).length;
  const high = s.high ?? (s.findings ?? []).filter((f) => f.severity === "High" || f.severity === "Critical").length;
  const cards: { page: Page; label: string; num: string; text: string }[] = [
    { page: "rules", label: "Rules", num: "v" + s.activeVersion, text: s.pending ? `v${s.pending.version} pending, activates at block ${s.pending.activateAt}` : `${versionCount(s)} version${versionCount(s) === 1 ? "" : "s"} on record` },
    { page: "promises", label: "Promises", num: promiseError(x) ? "?" : String(promiseList(x).length), text: promiseError(x) ? "the harness could not list them" : "invariants checked after every step" },
    { page: "tests", label: "Suite", num: ran ? `${passed}/${suite.length}` : String(suite.length), text: ran ? `passing under rules v${s.activeVersion}` : "scenarios, not run under the active rules" },
    { page: "findings", label: "Findings", num: String(s.findingCount ?? (s.findings ?? []).length), text: high ? `${high} High or Critical, permanent` : "no promise broken" },
    { page: "runs", label: "Runs", num: String(s.runCount ?? (s.runs ?? []).length), text: "executed on-chain on fresh sandboxes" },
    { page: "audit", label: "Live audit", num: "Replay", text: "check production against the published rules, free" },
  ];
  return (
    <div>
      <div className="grid3">
        {cards.map((c) => (
          <Link key={c.page} href={href(path, c.page)} className="card stat">
            <span className="eyebrow" style={{ color: "var(--muted)" }}>{c.label}</span>
            <span className={"num" + (c.page === "findings" && high ? " error" : "")}>{c.num}</span>
            <span className="muted small">{c.text}</span>
          </Link>
        ))}
      </div>
      <div className="card svc" style={{ marginTop: 16 }}>
        <div className="svc-head"><span className="eyebrow" style={{ color: "var(--muted)" }}>Recent runs</span><Link className="link-accent meta" href={href(path, "runs")}>All runs →</Link></div>
        <RunBars runs={s.runs ?? []} />
      </div>
      <div className="card card-pad" style={{ marginTop: 16 }}>
        <dl className="kv">
          <dt>Engine</dt><dd><a href={gnowebUrl(s.engine ?? "")}><code>{s.engine}</code></a> <span className="muted small">declared by the realm</span></dd>
          <dt>Harness</dt><dd><a href={gnowebUrl(s.harness ?? "")}><code>{s.harness}</code></a> <span className="muted small">declared by the realm; read its source to judge what the tests mean</span></dd>
          <dt>Admin</dt><dd><code>{s.admin}</code>{!s.adminActed && <span className="muted small"> named by the realm; unconfirmed until this address makes an admin call</span>}</dd>
          <dt>Registered</dt><dd>block {s.registeredAt}; rule changes wait {s.minDelay} blocks</dd>
          {s.prev && <><dt>Predecessor</dt><dd><Link href={"/r/" + s.prev}><code>{s.prev}</code></Link></dd></>}
          {!s.prev && s.claimsPrev && <><dt>Claims to succeed</dt><dd><code>{s.claimsPrev}</code> <span className="muted small">not confirmed by that realm&apos;s admin, so not a link: anyone can name any predecessor</span></dd></>}
          {s.next && <><dt>Successor</dt><dd><Link href={"/r/" + s.next}><code>{s.next}</code></Link></dd></>}
        </dl>
      </div>
    </div>
  );
}

function describe(rules: string): string[] {
  return rules.split(";").map((e) => e.trim()).filter(Boolean).map((e) => {
    const [name, value] = e.split("=");
    if (name === "cap") return `At most ${value} points per patron.`;
    const [pts, ...flags] = value.split("/");
    let out = `${name[0].toUpperCase() + name.slice(1)} earns ${pts} points`;
    for (const f of flags) {
      if (f === "unique") out += ", once per nonce";
      else if (f.startsWith("cd")) out += `, at most once every ${f.slice(2)} blocks`;
    }
    return out + ".";
  });
}

function Rules({ s }: { s: Summary }) {
  const blocksLeft = s.pending ? s.pending.activateAt - (s.height ?? 0) : 0;
  return (
    <div>
      <p className="lead" style={{ marginTop: 0 }}>Rules are data on-chain. A change waits {s.minDelay} blocks in public before it applies, and every action is scored under the version active at its height.</p>
      <div className="eyebrow" style={{ marginTop: 24 }}>Active: v{s.activeVersion}</div>
      {describe(s.rules ?? "").map((d) => <p key={d} style={{ margin: "6px 0" }}>{d}</p>)}
      <p className="small muted">Published text <code>{s.rules}</code></p>
      {s.pending && <AutoRefresh seconds={15} />}
      {s.pending && (
        <div className="banner st-warn" style={{ marginTop: 18, display: "block" }}>
          <div className="row"><span className="dot" /><span className="word">Rules v{s.pending.version} pending</span>
            <span className="mono small" style={{ marginLeft: "auto" }}>activates at block {s.pending.activateAt} · {blocksLeft > 0 ? `in ${blocksLeft} blocks, about ${eta(blocksLeft)} (as of block ${s.height})` : "now"}</span></div>
          <div className="diff" style={{ marginTop: 12, color: "var(--ink)" }}>
            {s.pending.diff.map((d) => { const [f, c] = d.split(/ (.+)/); return [<span key={d + "f"}>{f}</span>, <span key={d + "c"}>{c}</span>]; })}
          </div>
        </div>
      )}
      <div className="eyebrow" style={{ marginTop: 32 }}>History</div>
      {versionCount(s) > (s.versions ?? []).length && <p className="small muted">The newest {(s.versions ?? []).length} of {versionCount(s)} versions; <code>RulesText(path, v)</code> reads any of them.</p>}
      <div className="card scroll" style={{ marginTop: 10 }}>
        <table className="table">
          <thead><tr><th>Version</th><th>Rules</th><th>Proposed</th><th>Activates</th><th>State</th></tr></thead>
          <tbody>{(s.versions ?? []).map((v) => (
            <tr key={v.version}><td className="mono">v{v.version}</td><td><code>{v.text}</code></td><td className="mono">{v.proposedAt}</td><td className="mono">{v.activateAt}</td>
              <td><span className={"tag " + (v.state === "active" ? "ok" : v.state === "pending" ? "warn" : "")}>{v.state}</span></td></tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}

function PromiseList({ s, x }: { s: Summary; x: Extra }) {
  return (
    <div>
      <p className="lead" style={{ marginTop: 0 }}>Checked after every step of every run. A broken High or Critical promise is a permanent finding against this realm.</p>
      {promiseError(x) && <p className="error" role="alert">The harness could not list its promises: {promiseError(x)}</p>}
      <div className="grid3" style={{ marginTop: 20 }}>
        {promiseList(x).map((p) => (
          <div key={p.id} className="card card-link">
            <span className={"tag " + sevTone(p.severity)} style={{ alignSelf: "flex-start" }}>{p.severity}</span>
            <span className="h3">{p.id}</span>
            <span className="muted small">{p.desc}</span>
          </div>
        ))}
      </div>
      <p className="small muted" style={{ marginTop: 16 }}>Declared by the harness <a href={gnowebUrl(s.harness ?? "")}><code>{s.harness}</code></a>{typeof x.promises === "object" && x.promises.ruleVersion ? <>, as Stiles last listed them under rules v{x.promises.ruleVersion}</> : null}; <code>RULES-REPRODUCE</code> is added by Stiles.</p>
    </div>
  );
}

function Tests({ s, path, x }: { s: Summary; path: string; x: Extra }) {
  const examples = (s.suite ?? []).slice(0, 6).map((e) => ({ text: e.text, class: e.class }));
  return (
    <div>
      <div className="eyebrow">Suite v{s.suiteVersion}</div>
      <h2 className="h2" style={{ margin: "8px 0 16px" }}>The attacks it must survive.</h2>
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
      {s.status === "SUPERSEDED" ? (
        <div className="banner st-super" style={{ marginTop: 16, display: "block" }}>
          <div className="row"><span className="dot" /><span className="word">Replaced</span></div>
          <p style={{ margin: "8px 0 0" }}>This version was replaced by <Link href={"/r/" + s.next}><code>{s.next}</code></Link>. Runs here are still recorded, but they can&apos;t change its status, so the suite isn&apos;t offered. Test the successor instead.</p>
        </div>
      ) : (s.suite ?? []).length > 0 && (
        <div style={{ marginTop: 16 }}><SuiteRunner path={path} suite={(s.suite ?? []).map((e) => ({ text: e.text, class: e.class }))} runsAfter={href(path, "runs")} /></div>
      )}
      <div className="section" style={{ paddingBottom: 0 }}>
        <div className="eyebrow">Challenge</div>
        <h2 className="h2" style={{ margin: "8px 0 6px" }}>Try to break a promise.</h2>
        <p className="muted" style={{ marginTop: 0 }}>Simulate for free first. Run it on-chain to make the chain record the verdict, whoever you are.</p>
        {s.status === "SUPERSEDED" && <p className="stale small">This version is replaced, so a new finding here is recorded against it but changes nothing for integrators. To test what is live, challenge <Link href={"/r/" + s.next + "/-/tests"}><code>{s.next}</code></Link>.</p>}
        <ScenarioComposer path={path} examples={examples} invariants={promiseList(x).map((p) => p.id)} />
      </div>
    </div>
  );
}

function Findings({ s }: { s: Summary }) {
  const list = s.findings ?? [];
  return (
    <div>
      <p className="lead" style={{ marginTop: 0 }}>{list.length === 0 ? "No promise broken yet." : "Promises the chain saw broken. Findings never close: the engine is immutable, so only a successor can fix it."}</p>
      {(s.findingCount ?? 0) > list.length && (
        <p className="small muted">Showing the newest {list.length} of {s.findingCount}, oldest first; every finding has its own page and its record in the timeline.</p>
      )}
      {list.length > 0 && (
        <div className="card rows" style={{ marginTop: 16 }}>
          {list.map((f) => (
            <Link key={f.id} href={"/findings/" + f.id} className="entry">
              <div className="when"><span className={"tag " + sevTone(f.severity)}>{f.severity}</span><span className="date">{f.id}</span></div>
              <div><span className="h3" style={{ fontSize: 17 }}>{f.invariant} broken</span><div className="desc">Confirmed by {f.run} under rules v{f.ruleVersion} at block {f.confirmedAt}.</div></div>
              <span className="link-accent">Evidence →</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function Runs({ s }: { s: Summary }) {
  return (
    <div>
      <p className="lead" style={{ marginTop: 0 }}>Each run executed inside a transaction, on a fresh sandbox of the engine that was thrown away afterwards.</p>
      <p className="small muted">{s.runCount ?? 0} runs in all; the newest {(s.runs ?? []).length} are listed.</p>
      <div className="card svc" style={{ marginTop: 16 }}><RunBars runs={s.runs ?? []} /></div>
      <div className="card rows" style={{ marginTop: 12 }}>
        {(s.runs ?? []).map((r) => (
          <Link key={r.id} href={"/runs/" + r.id} className="entry">
            <div className="when"><span className={"tag " + verdictTone(r.verdict)}>{r.verdict}</span><span className="date">block {r.height}</span></div>
            <div><span className="ref">{r.id}</span><span className="muted small">rules v{r.ruleVersion} · suite v{r.suiteVersion}</span></div>
            <span className="link-accent">Trace →</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function Audit({ s, path, x }: { s: Summary; path: string; x: Extra }) {
  const text = x.audit ?? "";
  const rec = s.audit;
  return (
    <div>
      <p className="lead" style={{ marginTop: 0 }}>The production ledger, read through the realm&apos;s own getter and replayed against the rule version active at each record&apos;s height. Each record must also carry the next sequence number, so the getter can&apos;t skip or reorder records.</p>
      <div className="eyebrow" style={{ marginTop: 24 }}>On the record</div>
      {rec ? (
        <div className={"banner " + (rec.mismatches ? "st-bad" : "st-ok")} style={{ marginTop: 10, display: "block" }}>
          <div className="row"><span className="dot" /><span className="word">Records 1-{rec.records}: {rec.mismatches} mismatch{rec.mismatches === 1 ? "" : "es"}</span>
            <span className="mono small" style={{ marginLeft: "auto" }}>saved at block {rec.height}</span></div>
          {rec.first.length > 0 && <pre className="code small wrap-lines" style={{ marginTop: 10 }}>{rec.first.join("\n")}{rec.mismatches > rec.first.length ? `\n...and ${rec.mismatches - rec.first.length} more` : ""}</pre>}
        </div>
      ) : s.audit === undefined ? null : <p className="muted" style={{ marginTop: 8 }}>No audit saved yet. Anyone can save one; it then appears in the timeline as a hash-linked record.</p>}
      {/* SummaryJSON has "audit" (null until saved) only on deployments that can save one. */}
      {s.audit !== undefined ? (
        <div style={{ marginTop: 14 }}>
          <SignAction label={rec ? "Save the next records on the record" : "Save the audit on the record"} pkgPath={config.stiles} func="RecordLiveAudit" args={[path]} />
          <p className="small muted" style={{ marginTop: 6 }}>Each call audits up to 100 more records and costs gas; the realm&apos;s getter runs inside your transaction.</p>
        </div>
      ) : <p className="small muted" style={{ marginTop: 6 }}>This deployment of Stiles predates saved audits; the replay below is still live.</p>}
      <div className="eyebrow" style={{ marginTop: 28 }}>Since then, replayed now</div>
      {x.auditError ? <p className="error" role="alert">The live audit could not run: {x.auditError}</p> : (
        <div style={{ marginTop: 10 }}>
          <CodePanel label="AuditLive" copy={`gnokey query vm/qeval -remote ${config.rpc} -data ${shellQuote(`${config.stiles}.AuditLive(${gnoQuoted(path)}, 0, 0)`)}`}>
            <pre className="code wrap-lines">{text.split("\n").map((l, i) => (
              <span key={i}><span className={/(^seq |[1-9]\d* mismatch|^not audited)/.test(l.trim()) ? "s" : ""}>{l}</span>{"\n"}</span>
            ))}</pre>
          </CodePanel>
        </div>
      )}
      <p className="small muted" style={{ marginTop: 12 }}>Free and read-only: it starts from the saved checkpoint and replays up to 100 further records. It proves the ledger is consistent with the published rules; a dishonest getter could still lie about its own ledger.</p>
    </div>
  );
}

function Timeline({ s, path, x }: { s: Summary; path: string; x: Extra }) {
  const total = s.recordCount ?? 0;
  const page = typeof x.page === "object" ? x.page : null;
  const from = x.from ?? 1;
  const shown = page ? [...page.records].reverse() : [];
  const to = from + (page?.records.length ?? 0) - 1;
  const older = from > 1 ? from - 1 : 0; // any record of the previous page
  const newer = to < total ? to + 1 : 0;
  return (
    <div>
      <p className="lead" style={{ marginTop: 0 }}>Append-only and hash-linked: every record carries the hash of the one before it, so the history can be checked without trusting anyone.</p>
      {typeof x.page === "string" && <p className="error" role="alert">{x.page}</p>}
      {page && <RecordChainCheck realm={path} records={shown} total={total} from={from} />}
      <div className="row" style={{ marginTop: 12, justifyContent: "space-between" }}>
        <span className="small muted">Records {page && page.records.length ? `${from}–${to}` : "none"} of {total}</span>
        <span className="row" style={{ gap: 12 }}>
          {newer > 0 && <Link className="link-accent small" href={href(path, "timeline") + "?from=" + newer}>← Newer</Link>}
          {older > 0 && <Link className="link-accent small" href={href(path, "timeline") + "?from=" + older}>Older →</Link>}
          <a className="link-accent small" href={"/api/records?path=" + encodeURIComponent(path)} download>Export all (JSON)</a>
        </span>
      </div>
      <div style={{ marginTop: 12 }}><RecordRows records={shown} /></div>
    </div>
  );
}

function Integrate({ s, path }: { s: Summary; path: string }) {
  return (
    <div>
      <p className="lead" style={{ marginTop: 0 }}>One non-crossing read before you route value to this realm.</p>
      <div style={{ marginTop: 16 }}>
        <CodePanel tabs={["gno"]} copy={`if !stiles.IsVerified("${path}") {\n\tpanic("NOT_VERIFIED: " + stiles.StatusOf("${path}"))\n}`}>
          <pre className="code">
            <span className="k">import</span> <span className="s">"{config.stiles}"</span>{"\n\n"}
            <span className="k">if</span> !stiles.IsVerified(<span className="s">"{path}"</span>) {"{"}{"\n"}
            {"  "}panic(<span className="s">"NOT_VERIFIED: "</span> + stiles.StatusOf(<span className="s">"{path}"</span>)){"\n"}
            {"}"}
          </pre>
        </CodePanel>
      </div>
      <p className="small muted" style={{ marginTop: 12 }}>Today that returns <span className={"tag " + statusTone[s.status]}>{s.status}</span>. <Link className="link-accent" href="/docs/consume">All reads →</Link></p>
    </div>
  );
}

function Admin({ s, path }: { s: Summary; path: string }) {
  return (
    <div>
      <p className="lead" style={{ marginTop: 0 }}>What this realm&apos;s admin can change. Stiles accepts these only as a direct call from <code>{s.admin}</code>, so anyone else&apos;s wallet will be refused with <code>ERR_NOT_ADMIN</code>.</p>
      <AdminForms path={path} pending={s.pending ?? null} minDelay={s.minDelay ?? 0} activeRules={s.rules ?? ""} />
      <p className="small muted" style={{ marginTop: 20 }}>Every change is written to the hash-linked timeline. A rule change waits {s.minDelay} blocks in public before it applies.</p>
    </div>
  );
}
