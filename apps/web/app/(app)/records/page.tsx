import { messageOf, realms } from "@/lib/gno";
import { config, gnowebUrl } from "@/lib/config";
import type { RealmListItem } from "@/lib/types";
import RecordRows from "@/components/RecordRows";

export const metadata = { title: "Records" };

export const dynamic = "force-dynamic";

export default async function Records() {
  let list: RealmListItem[] = [];
  let realmTotal = 0;
  let error = "";
  try { const page = await realms(); list = page.realms; realmTotal = page.total; } catch (e) { error = messageOf(e); }
  // Each realm reports its newest 10 records; merge and keep the newest 40.
  const latest = list
    .flatMap((s) => s.records.map((r) => ({ r, realm: s.path })))
    .sort((a, b) => b.r.height - a.r.height || b.r.seq - a.r.seq)
    .slice(0, 40);
  const total = list.reduce((n, s) => n + s.recordCount, 0);
  return (
    <main>
      <div className="page-head">
        <div className="wrap">
          <div className="eyebrow">Integrity records</div>
          <h1 className="title" style={{ margin: "10px 0 12px" }}>What the chain recorded.</h1>
          <p className="lead" style={{ marginTop: 0 }}>
            Every registration, rule change, run, finding and successor link, newest first. Each realm&apos;s records form an
            append-only chain: every record carries the hash of the one before it.
          </p>
          <p className="small muted">{total} records across {list.length} realms{realmTotal > list.length ? ` (the first ${list.length} of ${realmTotal})` : ""}. Showing the newest {latest.length}; each realm&apos;s timeline has all of them. <a className="link-accent" href={gnowebUrl(config.stiles)}>Same records on gnoweb ↗</a></p>
        </div>
      </div>
      <section className="section">
        <div className="wrap">
          {error ? <p className="error" role="alert">{error}</p> : latest.length === 0
            ? <div className="card card-pad muted">Nothing recorded yet.</div>
            : <RecordRows records={latest.map((x) => x.r)} realms={latest.map((x) => x.realm.replace(/^gno\.land\/r\/[^/]+\//, ""))} />}
        </div>
      </section>
    </main>
  );
}
