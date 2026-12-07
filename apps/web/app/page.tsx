import Link from "next/link";
import { realms, ChainError } from "@/lib/gno";
import { config, gnowebUrl } from "@/lib/config";

export const dynamic = "force-dynamic";

export default async function Home() {
  let list: Awaited<ReturnType<typeof realms>> = [];
  let error = "";
  try { list = await realms(); } catch (e) { error = (e as ChainError).message; }
  return (
    <main className="page">
      <h1>Realms make promises. Anyone can try to break them. The chain keeps score.</h1>
      <p className="muted">
        Stiles runs adversarial scenarios against a fresh sandbox of a realm's logic, inside a transaction, and records
        the verdict against exact versions of the code and the rules. It never says a realm is safe; it says what was tested.
      </p>
      <form action="/verify" className="row" style={{ marginTop: 24 }}>
        <input name="path" placeholder="gno.land/r/… realm path" defaultValue={config.demoV1} style={{ flex: 1, minWidth: 260 }} />
        <button className="btn" type="submit">Check a realm</button>
      </form>

      <h2>Registered realms</h2>
      {error ? (
        <p className="error">
          {error}. The same pages are on gnoweb: <a href={gnowebUrl(config.stiles)}>{gnowebUrl(config.stiles)}</a>
        </p>
      ) : list.length === 0 ? (
        <p>No realms yet. A realm registers itself from its own code with <code>stiles.Register</code>.</p>
      ) : (
        <table>
          <thead><tr><th>Realm</th><th>Status</th><th>Rules</th><th>Suite</th><th>Findings</th></tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.path}>
                <td><Link href={"/r/" + r.path}><code>{r.path}</code></Link></td>
                <td className={"status s-" + r.status}>{r.status}</td>
                <td>v{r.rules}</td>
                <td>{r.suite} scenarios</td>
                <td>{r.findings}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
