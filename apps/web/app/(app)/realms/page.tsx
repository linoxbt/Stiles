import Link from "next/link";
import { freshnessOf, messageOf, realms } from "@/lib/gno";
import Freshness from "@/components/Freshness";
import type { RealmListItem } from "@/lib/types";
import { statusHeadline, statusTone } from "@/lib/status";
import RunBars from "@/components/RunBars";

export const metadata = { title: "Realms" };

export const dynamic = "force-dynamic";

const PAGE = 50;

export default async function Realms({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const f = Number((await searchParams).from);
  const from = Number.isInteger(f) && f > 0 ? f : 0;
  let list: RealmListItem[] = [];
  let total = 0;
  let error = "";
  let fresh: ReturnType<typeof freshnessOf>;
  let height: number | undefined;
  try {
    const page = await realms(from, PAGE);
    list = page.realms; total = page.total; fresh = freshnessOf(page); height = page.height;
  } catch (e) { error = messageOf(e); }
  const counts = (st: string) => list.filter((s) => s.status === st).length;
  return (
    <main>
      <div className="page-head">
        <div className="wrap">
          <div className="eyebrow">Realms</div>
          <h1 className="title" style={{ margin: "10px 0 12px" }}>Who kept their promises.</h1>
          <p className="lead" style={{ marginTop: 0 }}>Every realm registered with Stiles, its status as the chain computes it, and one square per recent run.</p>
          <div className="statbar" style={{ marginTop: 20 }}>
            <span className="tag ok">{counts("VERIFIED")} verified</span>
            <span className="tag bad">{counts("VIOLATION_CONFIRMED")} violation confirmed</span>
            <span className="tag warn">{counts("OUTDATED")} outdated</span>
            <span className="tag super">{counts("SUPERSEDED")} superseded</span>
            <span className="tag">{counts("UNTESTED") + counts("REGISTERED")} not yet verified</span>
            {total > list.length && <span className="small muted">on this page of {total}</span>}
            <Freshness height={height} />
          </div>
          {fresh?.stale && <Freshness f={fresh} height={height} />}
        </div>
      </div>
      <section className="section">
        <div className="wrap">
          <div className="section-head">
            <span className="eyebrow" style={{ color: "var(--muted)" }}>{list.length} registered</span>
            <div className="legend"><span><i style={{ background: "var(--ok-bar)" }} />Pass</span><span><i style={{ background: "var(--bad-bar)" }} />Violation</span><span><i style={{ background: "var(--line)" }} />No run</span></div>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
          {!error && list.length === 0 && (total > 0
            ? <div className="card card-pad muted">There are {total} realm{total === 1 ? "" : "s"}, none from number {from + 1} on. <Link href="/realms">Back to the first page</Link>.</div>
            : <div className="card card-pad muted">No realms yet. A realm registers itself from its own code with <code>stiles.Register</code>.</div>)}
          {list.length > 0 && (
            <div className="card rows">
              {list.map((s) => (
                <div key={s.path} className="svc">
                  <div className="svc-head">
                    <Link href={"/r/" + s.path}>{s.path}</Link>
                    <span className="meta">
                      <span>rules v{s.rules} · suite {s.suite} · runs {s.runCount} · findings {s.findings}</span>
                      <span className={"tag " + statusTone[s.status]}>{statusHeadline[s.status]}</span>
                    </span>
                  </div>
                  <RunBars runs={s.runs} />
                  <p className="small muted" style={{ margin: "10px 0 0" }}>{s.scope}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      {total > PAGE && (
          <div className="wrap row" style={{ justifyContent: "space-between", marginTop: 16 }}>
            <span className="small muted">Realms {from + 1}–{from + list.length} of {total}, in path order</span>
            <span className="row" style={{ gap: 12 }}>
              {from > 0 && <Link className="link-accent small" href={"/realms?from=" + Math.max(0, from - PAGE)}>← Previous</Link>}
              {from + list.length < total && <Link className="link-accent small" href={"/realms?from=" + (from + PAGE)}>Next →</Link>}
            </span>
          </div>
        )}
      </section>
    </main>
  );
}
