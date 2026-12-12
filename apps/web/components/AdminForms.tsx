"use client";
import { useState } from "react";
import { config } from "@/lib/config";
import SignAction from "@/components/SignAction";

const CLASSES = ["normal", "boundary", "unauthorised", "malformed", "double-claim", "replay"];
const CLASS_RE = /^[a-z+-]{1,32}$/;
const PATH_RE = /^gno\.land\/r\/[a-z0-9_]+(\/[a-z0-9_]+)+$/;

/**
 * The admin's four calls, each a form whose SignAction appears once the input
 * looks valid. Stiles checks everything again on-chain; this only stops
 * obvious typos before the wallet opens.
 */
export default function AdminForms({ path, pending, minDelay, activeRules }: {
  path: string; pending: { version: number; activateAt: number } | null; minDelay: number; activeRules: string;
}) {
  const [rules, setRules] = useState(activeRules);
  const [scenario, setScenario] = useState("");
  const [klass, setKlass] = useState("normal");
  const [next, setNext] = useState("");
  const classOk = CLASS_RE.test(klass); // the chain's rule: a-z, "-" and "+", at most 32

  return (
    <div className="grid2" style={{ marginTop: 20, gap: 16 }}>
      <section className="card card-pad">
        <div className="eyebrow">Rules</div>
        <h3 className="h3" style={{ margin: "6px 0 10px" }}>Propose a rule change</h3>
        {pending ? (
          <>
            <p className="small">Rules v{pending.version} are pending until block {pending.activateAt}. One change at a time: cancel it first to propose another.</p>
            <SignAction label={"Cancel v" + pending.version} pkgPath={config.stiles} func="CancelRules" args={[path]} />
          </>
        ) : (
          <>
            <label className="form-label" htmlFor="rules-text">Rules text, e.g. <code>checkin=10/cd100; quest=40/unique; cap=1000</code></label>
            <input id="rules-text" className="field" value={rules} onChange={(e) => setRules(e.target.value)} spellCheck={false} />
            <p className="small muted">It applies {minDelay} blocks after inclusion, by height alone.</p>
            {rules.trim() && rules.trim() !== activeRules
              ? <SignAction label="Propose" pkgPath={config.stiles} func="ProposeRules" args={[path, rules.trim()]} />
              : <p className="small muted">Edit the rules to propose a change.</p>}
          </>
        )}
      </section>

      <section className="card card-pad">
        <div className="eyebrow">Suite</div>
        <h3 className="h3" style={{ margin: "6px 0 10px" }}>Add a scenario</h3>
        <label className="form-label" htmlFor="sc-text">Scenario, e.g. <code>alice checkin; wait 100; alice checkin</code></label>
        <textarea id="sc-text" className="field" rows={3} value={scenario} onChange={(e) => setScenario(e.target.value)} spellCheck={false} />
        <label className="form-label" htmlFor="sc-class">Class</label>
        <input id="sc-class" className="field" list="sc-classes" value={klass} onChange={(e) => setKlass(e.target.value.trim())} />
        <datalist id="sc-classes">{CLASSES.map((c) => <option key={c} value={c} />)}</datalist>
        <p className="small muted">Simulate it on the Tests page first. Adding a scenario makes the suite new, so the realm needs a fresh suite pass.</p>
        {scenario.trim() && classOk
          ? <SignAction label="Add to suite" pkgPath={config.stiles} func="AddToSuite" args={[path, scenario.trim(), klass]} />
          : <p className="small muted">Write a scenario and a class (a-z, - and +).</p>}
      </section>

      <section className="card card-pad">
        <div className="eyebrow">Successor</div>
        <h3 className="h3" style={{ margin: "6px 0 10px" }}>Confirm a successor</h3>
        <label className="form-label" htmlFor="succ">Successor realm path (it must have named this realm when it registered)</label>
        <input id="succ" className="field" value={next} onChange={(e) => setNext(e.target.value.trim())} spellCheck={false} placeholder="gno.land/r/..." />
        <p className="small muted">The successor inherits every required regression of this line and must check every promise the line broke. This realm becomes SUPERSEDED.</p>
        {PATH_RE.test(next) && next !== path
          ? <SignAction label="Confirm successor" pkgPath={config.stiles} func="ConfirmSuccessor" args={[path, next]} />
          : <p className="small muted">Enter a realm path.</p>}
      </section>
    </div>
  );
}
