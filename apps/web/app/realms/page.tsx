import Link from "next/link";
import { messageOf, realms } from "@/lib/gno";
import type { RealmListItem } from "@/lib/types";
import { statusHeadline, statusTone } from "@/lib/status";
import RunBars from "@/components/RunBars";

export const dynamic = "force-dynamic";

export default async function Realms() {
  let list: RealmListItem[] = [];
  let error = "";
  try { list = await realms(); } catch (e) { error = messageOf(e); }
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
          </div>
        </div>
      </div>
      <section className="section">
        <div className="wrap">
          <div className="section-head">
            <span className="eyebrow" style={{ color: "var(--muted)" }}>{list.length} registered</span>
            <div className="legend"><span><i style={{ background: "var(--ok-bar)" }} />Pass</span><span><i style={{ background: "var(--bad-bar)" }} />Violation</span><span><i style={{ background: "var(--line)" }} />No run</span></div>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
          {!error && list.length === 0 && <div className="card card-pad muted">No realms yet. A realm registers itself from its own code with <code>stiles.Register</code>.</div>}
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
      </section>
    </main>
  );
}
