import type { Trace } from "@/lib/trace";
import { invariantColumns } from "@/lib/trace";

/**
 * One row per step, one column per invariant. A failing cell is filled in the
 * violation colour; the first failing row is pinned (highlighted).
 */
export default function TraceTable({ trace, invariants }: { trace: Trace; invariants: string[] }) {
  const cols = invariantColumns(trace.rows, invariants);
  const firstFail = trace.rows.find((r) => r.failed.length > 0)?.step;
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>Step</th>
            <th>Height</th>
            <th>Action</th>
            <th>Result</th>
            {cols.map((c) => <th key={c} className="mono" style={{ textAlign: "center" }}>{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {trace.rows.map((r) => (
            <tr key={r.step} className={r.step === firstFail ? "pinned" : ""} title={r.detail || undefined}>
              <td>{r.step}</td>
              <td className="muted">{r.height}</td>
              <td><code>{r.action}</code></td>
              <td className="small">{r.wait ? <span className="muted">time passes</span> : r.ok ? "accepted" : <span>rejected: {r.error}</span>}</td>
              {cols.map((c) =>
                r.wait ? <td key={c} /> : r.failed.includes(c)
                  ? <td key={c} className="fail">{c}</td>
                  : <td key={c} className="hold">holds</td>,
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {trace.rows.filter((r) => r.detail).map((r) => (
        <p key={r.step} className="small"><strong>Step {r.step}:</strong> <code>{r.detail}</code></p>
      ))}
    </div>
  );
}
