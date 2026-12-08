import Link from "next/link";
import { realms, summary, ChainError } from "@/lib/gno";
import type { Summary } from "@/lib/types";
import { statusHeadline, statusTone } from "@/lib/status";
import RunBars from "@/components/RunBars";

export const dynamic = "force-dynamic";

export default async function Realms() {
  let summaries: Summary[] = [];
  let error = "";
  try { summaries = await Promise.all((await realms()).map((r) => summary(r.path))); } catch (e) { error = (e as ChainError).message; }
  const counts = (st: string) => summaries.filter((s) => s.status === st).length;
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
            <span className="eyebrow" style={{ color: "var(--muted)" }}>{summaries.length} registered</span>
            <div className="legend"><span><i style={{ background: "var(--ok-bar)" }} />Pass</span><span><i style={{ background: "var(--bad-bar)" }} />Violation</span><span><i style={{ background: "var(--line)" }} />No run</span></div>
          </div>
          {error && <p className="error">{error}</p>}
          {!error && summaries.length === 0 && <div className="card card-pad muted">No realms yet. A realm registers itself from its own code with <code>stiles.Register</code>.</div>}
          {summaries.length > 0 && (
            <div className="card rows">
              {summaries.map((s) => (
                <div key={s.path} className="svc">
                  <div className="svc-head">
                    <Link href={"/r/" + s.path}>{s.path}</Link>
                    <span className="meta">
                      <span>rules v{s.activeVersion} · suite {s.suite?.length ?? 0} · findings {s.findings?.length ?? 0}</span>
                      <span className={"tag " + statusTone[s.status]}>{statusHeadline[s.status]}</span>
                    </span>
                  </div>
                  <RunBars runs={s.runs ?? []} />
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
