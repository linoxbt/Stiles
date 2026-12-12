import Link from "next/link";
import DocsShell from "@/components/DocsShell";

export const metadata = { title: "Lifecycle" };

const flow: [string, string, string][] = [
  ["REGISTERED", "neutral", "The realm called Register: rules v1 and its harness are published."],
  ["UNTESTED", "neutral", "The admin added suite scenarios; they haven't all passed under the current rules yet."],
  ["VERIFIED", "ok", "RunSuite passed every scenario and no High or Critical finding exists."],
  ["OUTDATED", "warn", "A rule change activated or the suite changed. No transaction needed: status is computed on read. Run the suite again."],
  ["VIOLATION_CONFIRMED", "bad", "Anyone's Run broke a High or Critical promise. Sticky: the engine is immutable."],
  ["SUPERSEDED", "super", "A successor registered and the old admin confirmed the link."],
];

export default function Page() {
  return (
    <DocsShell current="lifecycle" eyebrow="Lifecycle" title="How a realm's status changes." lead="Rule changes wait in public, statuses are computed on read, and confirmed bugs are fixed by successors.">
      <section id="statuses">
        <div className="eyebrow">Status lifecycle</div>
        <h2 className="h2" style={{ margin: "8px 0 14px" }}>Computed from records, never set.</h2>
        <div className="card rows">
          {flow.map(([s, tone, d], i) => (
            <div key={s} className="entry">
              <div className="when"><span className={"tag " + tone}>{s.replace(/_/g, " ")}</span><span className="date">stage {i + 1}</span></div>
              <div className="desc" style={{ marginTop: 0 }}>{d}</div>
              <span />
            </div>
          ))}
        </div>
      </section>

      <section className="section" id="rule-changes">
        <div className="eyebrow">Rule changes</div>
        <h2 className="h2" style={{ margin: "8px 0 14px" }}>Public notice, enforced.</h2>
        <p>The admin calls <code>ProposeRules(path, rulesText)</code> in a direct transaction. The new version activates after the realm's <code>minDelay</code> (at least 10 blocks); until then the status carries <code>RULE_CHANGE_PENDING</code>, so integrators can refuse realms mid-change. <code>CancelRules</code> withdraws a pending version, which stays in history. Every action is scored under the version active at its height, and the live audit checks exactly that.</p>
      </section>

<section className="section" id="successors">
            <div className="eyebrow">Lifecycle</div>
            <h2 className="h2" style={{ margin: "8px 0 14px" }}>Fixing a confirmed bug.</h2>
            <p>Engines are immutable, so a finding is permanent. Deploy v2 and register it naming v1 (same admin); then v1's admin calls <code>ConfirmSuccessor(v1, v2)</code> directly. v2 inherits every scenario that confirmed a finding on v1, then v1's suite; v1 shows SUPERSEDED with <code>VIOLATION_HISTORY</code>.</p>
            <p><Link className="link-accent" href="/realms">See it on the demo realms →</Link></p>
          </section>
    </DocsShell>
  );
}
