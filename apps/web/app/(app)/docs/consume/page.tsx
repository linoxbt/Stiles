import { config } from "@/lib/config";
import CodePanel from "@/components/CodePanel";
import DocsShell from "@/components/DocsShell";

export const metadata = { title: "Consume verification" };

const statuses: [string, string, string][] = [
  ["VERIFIED", "ok", "Every suite scenario passed under the active rules; no High or Critical finding. The only status for which IsVerified is true."],
  ["VIOLATION_CONFIRMED", "bad", "A High or Critical promise was broken by a scenario the chain executed. Permanent for this engine."],
  ["OUTDATED", "warn", "It passed before, but the rules or the suite changed since. Run the suite again."],
  ["UNTESTED", "neutral", "A suite exists but hasn't fully passed under the current rules and suite."],
  ["REGISTERED", "neutral", "Rules and a harness are published; no suite yet."],
  ["SUPERSEDED", "super", "A successor replaced this version. Its findings stay on the record."],
];

export default function Page() {
  return (
    <DocsShell current="consume" eyebrow="Consume verification" title="Check a verdict before you trust a realm." lead="One read, the full list of reads, and what each status means.">
<section id="consume">
            <div className="eyebrow">Consume verification</div>
            <h2 className="h2" style={{ margin: "8px 0 14px" }}>One line, before you route value.</h2>
            <CodePanel tabs={["gno"]} copy={`if !stiles.IsVerified(target) {\n\tpanic("NOT_VERIFIED: " + stiles.StatusOf(target))\n}`}>
              <pre className="code">
                <span className="k">import</span> <span className="s">"{config.stiles}"</span>{"\n\n"}
                <span className="k">if</span> !stiles.IsVerified(target) {"{"}{"\n"}
                {"  "}panic(<span className="s">"NOT_VERIFIED: "</span> + stiles.StatusOf(target)){"\n"}
                {"}"}
              </pre>
            </CodePanel>
            <p className="muted small" style={{ marginTop: 12 }}>To refuse realms in the middle of a rule change, also check that <code>Flags(target)</code> doesn't contain <code>RULE_CHANGE_PENDING</code>.</p>
          </section>
<section className="section" id="reads">
            <div className="eyebrow">Reads</div>
            <h2 className="h2" style={{ margin: "8px 0 14px" }}>All free, non-crossing and callable through qeval.</h2>
            <div className="card scroll">
              <table className="table">
                <thead><tr><th>Read</th><th>Returns</th></tr></thead>
                <tbody>
                  {[
                    ["IsVerified(path)", "true only for VERIFIED"],
                    ["StatusOf(path) · ScopeSentence(path) · Flags(path)", "the status, what it covers, and its flags"],
                    ["OpenFindings(path, spec.High)", "findings at or above a severity (they never close)"],
                    ["ActiveRules(path) · ActiveVersion(path) · PendingRules(path)", "the rulebook now and what's coming"],
                    ["Simulate(path, scenario)", "a free run that writes nothing; equals RunTrace of a later Run"],
                    ["RunTrace(id) · RunSummary(id) · FindingText(id)", "the evidence"],
                    ["RecordsText(path, from, limit) · RecordHash(…)", "the hash-linked history, recomputable off-chain"],
                    ["AuditLive(path, from, limit)", "the production ledger replayed against the rules; RecordLiveAudit(path) saves it"],
                    ["VerifiedSince(path) · Coverage(path)", "the block of the suite pass behind VERIFIED, and the promises the realm checks"],
                    ["PredecessorOf(path) · ClaimedPredecessor(path)", "a confirmed successor link vs. a mere claim"],
                    ["FindingIDsPage(path, from, limit) · FindingCount(path)", "every finding, 50 per page"],
                    ["RealmsJSON(from, limit) · SummaryJSON(path) · RunJSON(id)", "one query per page for front ends; a realms page holds at most 50"],
                  ].map(([a, b]) => <tr key={a}><td><code>{a}</code></td><td className="muted">{b}</td></tr>)}
                </tbody>
              </table>
            </div>
          </section>
<section className="section" id="statuses">
            <div className="eyebrow">Statuses</div>
            <h2 className="h2" style={{ margin: "8px 0 14px" }}>Computed from records, never set.</h2>
            <div className="grid3">
              {statuses.map(([s, tone, d]) => (
                <div key={s} className="card card-link">
                  <span className={"tag " + tone} style={{ alignSelf: "flex-start" }}>{s.replace(/_/g, " ")}</span>
                  <span className="muted small">{d}</span>
                </div>
              ))}
            </div>
          </section>
    </DocsShell>
  );
}
