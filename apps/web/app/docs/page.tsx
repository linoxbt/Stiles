import Link from "next/link";
import { config } from "@/lib/config";
import CodePanel from "@/components/CodePanel";

const statuses: [string, string, string][] = [
  ["VERIFIED", "ok", "Every suite scenario passed under the active rules; no High or Critical finding. The only status for which IsVerified is true."],
  ["VIOLATION_CONFIRMED", "bad", "A High or Critical promise was broken by a scenario the chain executed. Permanent for this engine."],
  ["OUTDATED", "warn", "It passed before, but the rules or the suite changed since. Run the suite again."],
  ["UNTESTED", "neutral", "A suite exists but hasn't fully passed under the current rules and suite."],
  ["REGISTERED", "neutral", "Rules and a harness are published; no suite yet."],
  ["SUPERSEDED", "super", "A successor replaced this version. Its findings stay on the record."],
];

export default function Docs() {
  return (
    <main>
      <div className="page-head">
        <div className="wrap">
          <div className="eyebrow">Documentation · integration</div>
          <h1 className="title" style={{ margin: "10px 0 12px" }}>Everything you need to integrate Stiles.</h1>
          <p className="lead" style={{ marginTop: 0 }}>Two surfaces: consume a verdict with one read, or make your realm verifiable with one harness file.</p>
          <div className="pills">
            <span className="eyebrow" style={{ color: "var(--muted)" }}>Jump to</span>
            {[["consume", "Consume"], ["statuses", "Statuses"], ["be-verified", "Be verified"], ["harness", "Harness rules"], ["scenarios", "Scenarios"], ["successors", "Fixing a bug"]].map(([id, t]) => (
              <a key={id} className="pill" href={"#" + id}>{t}</a>
            ))}
          </div>
        </div>
      </div>

      <div className="wrap docs" style={{ paddingTop: 40 }}>
        <aside className="side">
          <div className="group">Consume</div>
          <a href="#consume">One-line check</a><a href="#reads">All reads</a><a href="#statuses">Statuses</a>
          <div className="group">Be verified</div>
          <a href="#be-verified">The contract</a><a href="#harness">Harness rules</a><a href="#rules">Rules text</a><a href="#scenarios">Scenario language</a>
          <div className="group">Lifecycle</div>
          <a href="#successors">Fixing a confirmed bug</a>
        </aside>

        <div>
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
                    ["AuditLive(path, from, limit)", "the production ledger replayed against the rules"],
                    ["RealmsJSON() · SummaryJSON(path) · RunJSON(id)", "one query per page for front ends"],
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

          <section className="section" id="be-verified">
            <div className="eyebrow">Be verified</div>
            <h2 className="h2" style={{ margin: "8px 0 14px" }}>The integration contract.</h2>
            <div className="card rows">
              {[
                ["Engine in /p/", "Put logic in a /p/ engine whose methods take an explicit actor address. Keep the realm a thin wrapper that supplies cur.Previous().Address() and the chain height."],
                ["Score through rules.Score", "So the engine can't drift from the published rulebook. RULES-REPRODUCE checks it on every step."],
                ["Harness beside the engine", "A /p/…/harness with New() spec.Harness as a top-level function, about 120 lines."],
                ["Ledger getter", "Expose Ledger(from, limit int) []rules.ActionRecord from the realm, returning a copy."],
                ["Versioned paths", "/v1, /v2. Never private: a private package can't even be deployed as a harness."],
              ].map(([t, d], i) => (
                <div key={t} className="entry">
                  <div className="when"><span className="tag">step {i + 1}</span></div>
                  <div><span className="h3" style={{ fontSize: 17 }}>{t}</span><div className="desc">{d}</div></div>
                  <span />
                </div>
              ))}
            </div>
            <div style={{ marginTop: 16 }}>
              <CodePanel tabs={["realm.gno"]} copy={`func RegisterWithStiles(cur realm) {\n\tif !cur.Previous().IsUserCall() || cur.Previous().Address() != admin {\n\t\tpanic("admin only")\n\t}\n\tstiles.Register(cross(cur), admin, enginePath, harnessPath, harness.New, Ledger,\n\t\t"checkin=10/cd100; quest=50/unique; cap=1000", 20, "")\n}`}>
                <pre className="code">
                  <span className="k">func</span> RegisterWithStiles(cur realm) {"{"}{"\n"}
                  {"  "}<span className="k">if</span> !cur.Previous().IsUserCall() || cur.Previous().Address() != admin {"{"}{"\n"}
                  {"    "}panic(<span className="s">"admin only"</span>){"\n"}
                  {"  }"}{"\n"}
                  {"  "}stiles.Register(cross(cur), admin, enginePath, harnessPath, harness.New, Ledger,{"\n"}
                  {"    "}<span className="s">"checkin=10/cd100; quest=50/unique; cap=1000"</span>, 20, <span className="s">""</span>){"\n"}
                  {"}"}
                </pre>
              </CodePanel>
            </div>
            <p className="muted small" style={{ marginTop: 12 }}>Then the admin adds scenarios with <code>AddToSuite(path, scenario, class)</code>, and anyone can call <code>RunSuite(path)</code>.</p>
          </section>

          <section className="section" id="harness">
            <div className="eyebrow">Harness rules</div>
            <h2 className="h2" style={{ margin: "8px 0 14px" }}>What a test adapter may do.</h2>
            <div className="grid3">
              {[
                ["Live in /p/", "A realm-declared harness runs under its realm's authority, so any panic in it aborts the whole run."],
                ["No realms, no banker", "Never import a realm, hold a realm value or use a banker. Stiles only hands it copies."],
                ["Deterministic", "No map iteration order, no chain height except the height argument. Simulate must equal Run."],
                ["Errors over panics", "A panic is recovered and recorded as a rejected step, but errors read better."],
                ["At most 12 promises", "Unique IDs. RULES-REPRODUCE is added by Stiles itself."],
                ["Public and immutable", "The harness path is named in every record and on every status, so readers can check it."],
              ].map(([t, d]) => <div key={t} className="card card-link"><span className="h3" style={{ fontSize: 17 }}>{t}</span><span className="muted small">{d}</span></div>)}
            </div>
          </section>

          <section className="section" id="rules">
            <div className="eyebrow">Rules text</div>
            <h2 className="h2" style={{ margin: "8px 0 14px" }}>Data, not code, with enforced notice.</h2>
            <CodePanel label="rules"><pre className="code"><span className="k">checkin</span>=10/cd100; <span className="k">quest</span>=50/unique; <span className="k">cap</span>=1000</pre></CodePanel>
            <p className="muted small" style={{ marginTop: 12 }}><code>kind=points[/cdN][/unique]</code>, separated by <code>;</code>, plus optional <code>cap=N</code>. At most 16 actions, points 0 to 10,000. Changes go through <code>ProposeRules</code> and activate after the realm's <code>minDelay</code> (at least 10 blocks); <code>CancelRules</code> withdraws one.</p>
          </section>

          <section className="section" id="scenarios">
            <div className="eyebrow">Scenario language</div>
            <h2 className="h2" style={{ margin: "8px 0 14px" }}>One line of text, never deployed code.</h2>
            <CodePanel tabs={["scenario"]}>
              <pre className="code">
                <span className="ln">1</span><span className="k">attacker</span> quest q1{"\n"}
                <span className="ln">2</span><span className="k">attacker</span> quest q2{"\n"}
                <span className="ln">3</span><span className="k">wait</span> 100{"\n"}
                <span className="ln">4</span><span className="k">attacker</span> claim 100
              </pre>
            </CodePanel>
            <p className="muted small" style={{ marginTop: 12 }}>Steps separated by <code>;</code>; each is <code>actor op args…</code> or <code>wait N</code>. Actors <code>admin alice attacker bob carol</code> have hash-derived addresses nobody holds a key for. At most 32 steps, 4 args, 2,000 bytes. Whitespace variants are the same scenario.</p>
          </section>

          <section className="section" id="successors">
            <div className="eyebrow">Lifecycle</div>
            <h2 className="h2" style={{ margin: "8px 0 14px" }}>Fixing a confirmed bug.</h2>
            <p>Engines are immutable, so a finding is permanent. Deploy v2 and register it naming v1 (same admin); then v1's admin calls <code>ConfirmSuccessor(v1, v2)</code> directly. v2 inherits every scenario that confirmed a finding on v1, then v1's suite; v1 shows SUPERSEDED with <code>VIOLATION_HISTORY</code>.</p>
            <p><Link className="link-accent" href="/#realms">See it on the demo realms →</Link></p>
          </section>
        </div>
      </div>
    </main>
  );
}
