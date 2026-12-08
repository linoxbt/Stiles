import type { Trace } from "@/lib/trace";
import { invariantColumns } from "@/lib/trace";

/** One row per step, one column per promise. The first failing row is pinned. */
export default function TraceTable({ trace, invariants }: { trace: Trace; invariants: string[] }) {
  const cols = invariantColumns(trace.rows, invariants);
  const firstFail = trace.rows.find((r) => r.failed.length > 0)?.step;
  return (
    <div>
      <div className="card scroll">
        <table className="table">
          <thead>
            <tr>
              <th>Step</th><th>Height</th><th>Action</th><th>Result</th>
              {cols.map((c) => <th key={c} style={{ textAlign: "center" }}>{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {trace.rows.map((r) => (
              <tr key={r.step} className={r.step === firstFail ? "pinned" : ""} title={r.detail || undefined}>
                <td className="mono">{r.step}</td>
                <td className="mono muted">{r.height}</td>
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
      </div>
      {trace.rows.filter((r) => r.detail).map((r) => (
        <p key={r.step} className="small" style={{ margin: "10px 0 0" }}><span className="eyebrow">Step {r.step}</span> <code>{r.detail}</code></p>
      ))}
    </div>
  );
}
