import Link from "next/link";
import { summary, ChainError } from "@/lib/gno";
import { config } from "@/lib/config";
import StatusLine from "@/components/StatusLine";

export const dynamic = "force-dynamic";

export default async function Verify({ searchParams }: { searchParams: Promise<{ path?: string }> }) {
  const path = ((await searchParams).path ?? "").trim();
  let s = null, error = "";
  if (path) { try { s = await summary(path); } catch (e) { error = (e as ChainError).message; } }
  return (
    <main className="page">
      <h1>Verify a realm</h1>
      <p className="muted">For integrators: the same answer your realm gets from <code>stiles.IsVerified(path)</code>.</p>
      <form className="row">
        <input name="path" defaultValue={path || config.demoV2} style={{ flex: 1, minWidth: 260 }} />
        <button className="btn" type="submit">Check</button>
      </form>
      {error && <p className="error">{error}</p>}
      {s && (
        <>
          <StatusLine status={s.status} scope={s.scope} flags={s.flags} />
          <dl className="kv">
            <dt>IsVerified</dt><dd><code>{String(s.status === "VERIFIED")}</code></dd>
            <dt>StatusOf</dt><dd><code>{s.status}</code></dd>
            {s.activeVersion !== undefined && <><dt>ActiveVersion</dt><dd><code>{s.activeVersion}</code></dd></>}
            {s.findings && <><dt>OpenFindings(High)</dt><dd><code>{s.findings.filter((f) => f.severity === "High" || f.severity === "Critical").length}</code></dd></>}
          </dl>
          {s.status !== "UNREGISTERED" && <p><Link href={"/r/" + s.path}>Full record for {s.path}</Link></p>}
          <h2>Gate your realm on it</h2>
          <pre className="box">{`import "${config.stiles}"

func Enroll(cur realm, target string) {
\tif !stiles.IsVerified(target) {
\t\tpanic("NOT_VERIFIED: " + stiles.StatusOf(target))
\t}
\t// ...
}`}</pre>
        </>
      )}
    </main>
  );
}
