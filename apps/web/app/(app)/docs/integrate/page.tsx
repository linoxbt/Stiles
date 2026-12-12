import CodePanel from "@/components/CodePanel";
import DocsShell from "@/components/DocsShell";

export const metadata = { title: "Be verified" };

export default function Page() {
  return (
    <DocsShell current="integrate" eyebrow="Be verified" title="Make your realm verifiable." lead="The engine, harness and realm contract, the harness rules, and the two small languages Stiles reads: rules text and scenarios.">
<section id="be-verified">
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
                ["At most 9 promises", "Unique IDs. RULES-REPRODUCE is added by Stiles itself, so a successor can inherit one regression per promise."],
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
    </DocsShell>
  );
}
