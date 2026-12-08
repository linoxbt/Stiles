import { realms, summary, ChainError } from "@/lib/gno";
import { config, gnowebUrl } from "@/lib/config";
import type { Summary } from "@/lib/types";
import RecordRows from "@/components/RecordRows";

export const dynamic = "force-dynamic";

export default async function Records() {
  let summaries: Summary[] = [];
  let error = "";
  try { summaries = await Promise.all((await realms()).map((r) => summary(r.path))); } catch (e) { error = (e as ChainError).message; }
  const latest = summaries
    .flatMap((s) => (s.records ?? []).map((r) => ({ r, realm: s.path })))
    .sort((a, b) => b.r.height - a.r.height || b.r.seq - a.r.seq)
    .slice(0, 40);
  const total = summaries.reduce((n, s) => n + (s.recordCount ?? 0), 0);
  return (
    <main>
      <div className="page-head">
        <div className="wrap">
          <div className="eyebrow">Integrity records</div>
          <h1 className="title" style={{ margin: "10px 0 12px" }}>What the chain recorded.</h1>
          <p className="lead" style={{ marginTop: 0 }}>
            Every registration, rule change, run, finding and successor link, newest first. Each realm's records form an
            append-only chain: every record carries the hash of the one before it.
          </p>
          <p className="small muted">{total} records across {summaries.length} realms. Showing the newest {latest.length}. <a className="link-accent" href={gnowebUrl(config.stiles)}>Same records on gnoweb ↗</a></p>
        </div>
      </div>
      <section className="section">
        <div className="wrap">
          {error ? <p className="error">{error}</p> : latest.length === 0
            ? <div className="card card-pad muted">Nothing recorded yet.</div>
            : <RecordRows records={latest.map((x) => x.r)} realms={latest.map((x) => x.realm.replace(/^gno\.land\/r\/[^/]+\//, ""))} />}
        </div>
      </section>
    </main>
  );
}
