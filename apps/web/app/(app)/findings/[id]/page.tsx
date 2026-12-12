import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import AutoRefresh from "@/components/AutoRefresh";
import { finding, freshnessOf, messageOf } from "@/lib/gno";
import Freshness from "@/components/Freshness";
import { FINDING_RE } from "@/lib/ids";
import { config, gnowebUrl } from "@/lib/config";
import CodePanel from "@/components/CodePanel";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: "Finding " + decodeURIComponent((await params).id) };
}

const sevTone = (s: string) => (s === "Critical" || s === "High" ? "bad" : s === "Medium" ? "warn" : "neutral");

/** One confirmed finding: which promise broke, where, and the evidence run. */
export default async function FindingPage({ params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await params).id);
  if (!FINDING_RE.test(id)) notFound();
  let v;
  try { v = await finding(id); } catch (e) {
    return <main className="wrap page-head"><div className="eyebrow">Finding</div><h1 className="title" style={{ marginTop: 10 }}>{id}</h1><p className="error" role="alert">{messageOf(e)}</p></main>;
  }
  if (!v) {
    // Right after this browser's own transaction the RPC node it reads from
    // may be a block behind: say so and re-read, instead of "not found".
    if ((await cookies()).get("stiles_fresh")) {
      return (
        <main className="wrap page-head" aria-busy="true">
          <AutoRefresh seconds={3} />
          <div className="eyebrow">Finding</div>
          <h1 className="title" style={{ marginTop: 10 }}>{id}</h1>
          <p>Your transaction was included, but the RPC hasn&apos;t caught up with it yet. This page re-reads the chain every few seconds.</p>
        </main>
      );
    }
    notFound();
  }
  const f = v.finding;
  const name = v.realm.replace(/^gno\.land\/r\/[^/]+\//, "");
  return (
    <main>
      <div className="page-head">
        <div className="wrap">
          <div className="crumbs">
            <Link href="/realms">Realms</Link><span>/</span><Link href={"/r/" + v.realm}>{name}</Link><span>/</span>
            <Link href={"/r/" + v.realm + "/-/findings"}>Findings</Link><span>/</span><span>{f.id}</span>
          </div>
          <h1 className="title" style={{ margin: "12px 0 18px" }}>{f.invariant} broken</h1>
          {freshnessOf(v)?.stale && <Freshness f={freshnessOf(v)} />}
          <div className="banner st-bad">
            <span className="dot" /><span className="word">{f.severity} finding · {f.id}</span>
            <span className={"tag side " + sevTone(f.severity)}>{f.severity}</span>
          </div>
          <p className="scope">
            The chain executed a scenario against this realm&apos;s declared engine and harness and saw the promise
            {" "}<code>{f.invariant}</code> break. Findings are permanent: the engine is immutable, so the fix is a successor.
            {v.next && <> This realm was replaced by <Link className="link-accent" href={"/r/" + v.next}><code>{v.next}</code></Link>.</>}
          </p>
        </div>
      </div>
      <section className="section">
        <div className="wrap hero-grid" style={{ alignItems: "start" }}>
          <div className="card card-pad">
            <dl className="kv">
              <dt>Realm</dt><dd><Link href={"/r/" + v.realm}><code>{v.realm}</code></Link></dd>
              <dt>Engine</dt><dd><a href={gnowebUrl(v.engine)}><code>{v.engine}</code></a> <span className="muted small">declared</span></dd>
              <dt>Harness</dt><dd><a href={gnowebUrl(v.harness)}><code>{v.harness}</code></a> <span className="muted small">declared</span></dd>
              <dt>Rules</dt><dd>v{f.ruleVersion}</dd>
              <dt>Confirmed</dt><dd>block {v.confirmedAt}</dd>
              <dt>Scenario hash</dt><dd><code className="small">{f.scenario}</code></dd>
            </dl>
          </div>
          <div>
            <CodePanel tabs={["scenario"]} copy={v.scenarioText}>
              <pre className="code">{v.scenarioText.split(";").map((s, i) => (
                <span key={i}><span className="ln">{i + 1}</span>{s.trim()}{"\n"}</span>
              ))}</pre>
            </CodePanel>
            <p style={{ marginTop: 14 }}>
              <Link className="btn" href={"/runs/" + f.run}>Evidence: {f.run} →</Link>{" "}
              <a className="link-accent small" href={gnowebUrl(config.stiles, "finding/" + f.id)}>Same finding on gnoweb ↗</a>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
