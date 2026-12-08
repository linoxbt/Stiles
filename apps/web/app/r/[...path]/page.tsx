import Link from "next/link";
import { notFound } from "next/navigation";
import { summary, ChainError } from "@/lib/gno";
import { config, gnowebUrl } from "@/lib/config";
import type { Summary } from "@/lib/types";
import { statusHeadline, statusTone, verdictTone } from "@/lib/status";
import StatusBanner from "@/components/StatusBanner";
import ScenarioComposer from "@/components/ScenarioComposer";
import SignAction from "@/components/SignAction";
import RecordRows from "@/components/RecordRows";
import RunBars from "@/components/RunBars";
import CodePanel from "@/components/CodePanel";
import SideNav from "@/components/SideNav";
import { RecordChainCheck } from "@/components/ChainCheck";

export const dynamic = "force-dynamic";

// A realm's record is split into independent pages: /r/<realm path> is the
// overview, and /r/<realm path>/-/<page> each section. The "-" separates the
// realm path (which has slashes) from the page name.
const PAGES = ["rules", "promises", "tests", "findings", "runs", "audit", "timeline", "integrate"] as const;
type Page = (typeof PAGES)[number] | "overview";

const TITLES: Record<Page, string> = {
  overview: "Overview", rules: "Rules", promises: "Promises", tests: "Tests", findings: "Findings",
  runs: "Runs", audit: "Live audit", timeline: "Timeline", integrate: "Check it from your realm",
};

function parse(segments: string[]): { path: string; page: Page } | null {
  const parts = segments.map(decodeURIComponent);
  const i = parts.indexOf("-");
  if (i < 0) return { path: parts.join("/"), page: "overview" };
  const page = parts[i + 1] as Page;
  if (!PAGES.includes(page as (typeof PAGES)[number]) || parts.length !== i + 2) return null;
  return { path: parts.slice(0, i).join("/"), page };
}

const href = (path: string, page: Page) => "/r/" + path + (page === "overview" ? "" : "/-/" + page);
const sevTone = (s: string) => (s === "Critical" || s === "High" ? "bad" : s === "Medium" ? "warn" : "neutral");

export default async function RealmPage({ params }: { params: Promise<{ path: string[] }> }) {
  const parsed = parse((await params).path);
  if (!parsed) notFound();
  const { path, page } = parsed;

  let s: Summary;
  try { s = await summary(path); } catch (e) {
    return (
      <main className="wrap page-head">
        <div className="eyebrow">Realm record</div>
        <h1 className="title" style={{ marginTop: 10 }}><code style={{ fontSize: "0.6em" }}>{path}</code></h1>
        <p className="error">{(e as ChainError).message}</p>
        <p>gnoweb fallback: <a href={gnowebUrl(config.stiles, "realm/" + path)}>{gnowebUrl(config.stiles, "realm/" + path)}</a></p>
      </main>
    );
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
              <StatusBanner status={s.status} scope={s.scope} flags={s.flags} side={<span className="mono small">block {s.height}</span>} />
            </>
          ) : (
            <div className="row" style={{ marginTop: 12, justifyContent: "space-between" }}>
              <h1 className="title">{TITLES[page]}</h1>
              <Link href={href(path, "overview")} className={"tag " + statusTone[s.status]} style={{ textDecoration: "none" }}>{name} · {statusHeadline[s.status]}</Link>
            </div>
          )}
        </div>
      </div>

      <div className="wrap docs" style={{ paddingTop: 40 }}>
        <SideNav groups={groups} current={page} />
        <div>{renderPage(page, s, path)}</div>
      </div>
    </main>
  );
}

function renderPage(page: Page, s: Summary, path: string) {
  switch (page) {
    case "overview": return <Overview s={s} path={path} />;
    case "rules": return <Rules s={s} />;
    case "promises": return <Promises s={s} />;
    case "tests": return <Tests s={s} path={path} />;
    case "findings": return <Findings s={s} />;
    case "runs": return <Runs s={s} />;
    case "audit": return <Audit s={s} path={path} />;
    case "timeline": return <Timeline s={s} path={path} />;
    case "integrate": return <Integrate s={s} path={path} />;
  }
}

function Overview({ s, path }: { s: Summary; path: string }) {
  const suite = s.suite ?? [];
  const passed = suite.filter((e) => e.verdict === "PASS").length;
  const ran = suite.filter((e) => e.verdict).length;
  const high = (s.findings ?? []).filter((f) => f.severity === "High" || f.severity === "Critical").length;
  const auditClean = (s.audit ?? "").includes("no mismatches");
  const cards: { page: Page; label: string; num: string; text: string }[] = [
    { page: "rules", label: "Rules", num: "v" + s.activeVersion, text: s.pending ? `v${s.pending.version} pending, activates at block ${s.pending.activateAt}` : `${(s.versions ?? []).length} version${(s.versions ?? []).length === 1 ? "" : "s"} on record` },
    { page: "promises", label: "Promises", num: String((s.promises ?? []).length), text: "invariants checked after every step" },
    { page: "tests", label: "Suite", num: ran ? `${passed}/${suite.length}` : String(suite.length), text: ran ? `passing under rules v${s.activeVersion}` : "scenarios, not run under the active rules" },
    { page: "findings", label: "Findings", num: String((s.findings ?? []).length), text: high ? `${high} High or Critical, permanent` : "no promise broken" },
    { page: "runs", label: "Runs", num: String((s.runs ?? []).length), text: "executed on-chain on fresh sandboxes" },
    { page: "audit", label: "Live audit", num: auditClean ? "clean" : "mismatch", text: "production replayed against the rules" },
  ];
  return (
    <div>
      <div className="grid3">
        {cards.map((c) => (
          <Link key={c.page} href={href(path, c.page)} className="card stat">
            <span className="eyebrow" style={{ color: "var(--muted)" }}>{c.label}</span>
            <span className={"num" + (c.page === "findings" && high ? " error" : c.page === "audit" && !auditClean ? " error" : "")}>{c.num}</span>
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
          <dt>Engine</dt><dd><code>{s.engine}</code></dd>
          <dt>Harness</dt><dd><code>{s.harness}</code> <span className="muted small">the test adapter: public and immutable, named in every record</span></dd>
          <dt>Admin</dt><dd><code>{s.admin}</code></dd>
          <dt>Registered</dt><dd>block {s.registeredAt}; rule changes wait {s.minDelay} blocks</dd>
          {s.prev && <><dt>Predecessor</dt><dd><Link href={"/r/" + s.prev}><code>{s.prev}</code></Link></dd></>}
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
      {s.pending && (
        <div className="banner st-warn" style={{ marginTop: 18, display: "block" }}>
          <div className="row"><span className="dot" /><span className="word">Rules v{s.pending.version} pending</span>
            <span className="mono small" style={{ marginLeft: "auto" }}>activates at block {s.pending.activateAt} · in {blocksLeft} blocks</span></div>
          <div className="diff" style={{ marginTop: 12, color: "var(--ink)" }}>
            {s.pending.diff.map((d) => { const [f, c] = d.split(/ (.+)/); return [<span key={d + "f"}>{f}</span>, <span key={d + "c"}>{c}</span>]; })}
          </div>
        </div>
      )}
      <div className="eyebrow" style={{ marginTop: 32 }}>History</div>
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

function Promises({ s }: { s: Summary }) {
  return (
    <div>
      <p className="lead" style={{ marginTop: 0 }}>Checked after every step of every run. A broken High or Critical promise is a permanent finding against this engine.</p>
      <div className="grid3" style={{ marginTop: 20 }}>
        {(s.promises ?? []).map((p) => (
          <div key={p.id} className="card card-link">
            <span className={"tag " + sevTone(p.severity)} style={{ alignSelf: "flex-start" }}>{p.severity}</span>
            <span className="h3">{p.id}</span>
            <span className="muted small">{p.desc}</span>
          </div>
        ))}
      </div>
      <p className="small muted" style={{ marginTop: 16 }}>Declared by the harness <code>{s.harness}</code>; <code>RULES-REPRODUCE</code> is added by Stiles.</p>
    </div>
  );
}

function Tests({ s, path }: { s: Summary; path: string }) {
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
      {(s.suite ?? []).length > 0 && <div style={{ marginTop: 16 }}><SignAction label="Run the suite on-chain" pkgPath={config.stiles} func="RunSuite" args={[path]} /></div>}
      <div className="section" style={{ paddingBottom: 0 }}>
        <div className="eyebrow">Challenge</div>
        <h2 className="h2" style={{ margin: "8px 0 6px" }}>Try to break a promise.</h2>
        <p className="muted" style={{ marginTop: 0 }}>Simulate for free first. Run it on-chain to make the chain record the verdict, whoever you are.</p>
        <ScenarioComposer path={path} examples={examples} invariants={(s.promises ?? []).map((p) => p.id)} />
      </div>
    </div>
  );
}

function Findings({ s }: { s: Summary }) {
  const list = s.findings ?? [];
  return (
    <div>
      <p className="lead" style={{ marginTop: 0 }}>{list.length === 0 ? "No promise broken yet." : "Promises the chain saw broken. Findings never close: the engine is immutable, so only a successor can fix it."}</p>
      {list.length > 0 && (
        <div className="card rows" style={{ marginTop: 16 }}>
          {list.map((f) => (
            <Link key={f.id} href={"/runs/" + f.run} className="entry">
              <div className="when"><span className={"tag " + sevTone(f.severity)}>{f.severity}</span><span className="date">{f.id}</span></div>
              <div><span className="h3" style={{ fontSize: 17 }}>{f.invariant} broken</span><div className="desc">Confirmed by {f.run} under rules v{f.ruleVersion}.</div></div>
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

function Audit({ s, path }: { s: Summary; path: string }) {
  return (
    <div>
      <p className="lead" style={{ marginTop: 0 }}>The production ledger, read through the realm's own getter and replayed against the rule version each record claims. Free and read-only.</p>
      <div style={{ marginTop: 16 }}>
        <CodePanel label="AuditLive" copy={`gnokey query vm/qeval -remote ${config.rpc} -data '${config.stiles}.AuditLive(\`${path}\`, 0, 200)'`}>
          <pre className="code">{(s.audit ?? "").split("\n").map((l, i) => (
            <span key={i}>{i === 0 ? <span className={l.includes("no mismatches") ? "" : "s"}>{l}</span> : <span className="s">{l}</span>}{"\n"}</span>
          ))}</pre>
        </CodePanel>
      </div>
      <p className="small muted" style={{ marginTop: 12 }}>It proves the ledger is consistent with the published rules. A dishonest getter could still lie about its own ledger.</p>
    </div>
  );
}

function Timeline({ s, path }: { s: Summary; path: string }) {
  return (
    <div>
      <p className="lead" style={{ marginTop: 0 }}>Append-only and hash-linked: every record carries the hash of the one before it, so the history can be checked without trusting anyone.</p>
      <RecordChainCheck realm={path} records={s.records ?? []} total={s.recordCount ?? 0} />
      <div style={{ marginTop: 12 }}><RecordRows records={s.records ?? []} /></div>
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
