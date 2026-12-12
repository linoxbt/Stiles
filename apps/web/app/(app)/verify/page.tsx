import Link from "next/link";
import { messageOf, realms, summary } from "@/lib/gno";
import { PATH_RE } from "@/lib/ids";
import { config } from "@/lib/config";
import StatusBanner from "@/components/StatusBanner";
import CodePanel from "@/components/CodePanel";

export const metadata = { title: "Verify a realm" };

export const dynamic = "force-dynamic";

export default async function Verify({ searchParams }: { searchParams: Promise<{ path?: string }> }) {
  const path = ((await searchParams).path ?? "").trim();
  let s = null, error = "";
  let known: string[] = [];
  const [list, sum] = await Promise.allSettled([
    realms(),
    path && PATH_RE.test(path) ? summary(path) : Promise.reject(null),
  ]);
  if (list.status === "fulfilled") known = list.value.realms.map((r) => r.path);
  if (path && !PATH_RE.test(path)) error = "That is not a package path: use letters, digits and _ . / - only.";
  else if (path && sum.status === "fulfilled") s = sum.value;
  else if (path && sum.status === "rejected") error = messageOf(sum.reason);
  const high = s?.high ?? s?.findings?.filter((f) => f.severity === "High" || f.severity === "Critical").length ?? 0;
  return (
    <main>
      <div className="page-head">
        <div className="wrap">
          <div className="eyebrow">Verify · for integrators</div>
          <h1 className="title" style={{ margin: "10px 0 12px" }}>Check a realm before you trust it.</h1>
          <p className="lead" style={{ marginTop: 0 }}>The same answer your realm gets from <code>stiles.IsVerified(path)</code>, with the scope that comes with it.</p>
          <form className="search" style={{ marginTop: 24 }}>
            <span className="muted">⌕</span>
            <label htmlFor="verify-path" className="sr-only">Realm path</label>
            <input id="verify-path" name="path" defaultValue={path} placeholder="gno.land/r/… realm path" maxLength={200} autoComplete="off" />
            <span className="kbd">Enter</span>
          </form>
          {known.length > 0 && (
            <div className="pills">
              <span className="eyebrow" style={{ color: "var(--muted)" }}>Registered</span>
              {known.map((k) => <Link key={k} className="pill mono" style={{ fontSize: 12 }} href={"/verify?path=" + encodeURIComponent(k)}>{k.replace(/^gno\.land\/r\/[^/]+\//, "")}</Link>)}
            </div>
          )}
        </div>
      </div>
      {(error || s) && (
        <section className="section">
          <div className="wrap">
            {error && <p className="error" role="alert">{error}</p>}
            {s && (
              <div className="hero-grid" style={{ alignItems: "start" }}>
                <div>
                  <StatusBanner status={s.status} scope={s.scope} flags={s.flags} />
                  {s.status !== "UNREGISTERED" && <p style={{ marginTop: 18 }}><Link className="link-accent" href={"/r/" + s.path}>Full record for {s.path} →</Link></p>}
                </div>
                <div>
                  <CodePanel label="What your realm reads">
                    <div className="events">
                      <div className="ev"><span className="t">IsVerified</span><span className={"d " + (s.status === "VERIFIED" ? "ok" : "bad")} /><span>{String(s.status === "VERIFIED")}</span><span className="m">bool</span></div>
                      <div className="ev"><span className="t">StatusOf</span><span className="d info" /><span>{s.status}</span><span className="m">string</span></div>
                      {s.activeVersion !== undefined && <div className="ev"><span className="t">Active</span><span className="d info" /><span>rules v{s.activeVersion}</span><span className="m">int</span></div>}
                      {s.findings && <div className="ev"><span className="t">High+</span><span className={"d " + (high ? "bad" : "ok")} /><span>{high} open findings</span><span className="m">int</span></div>}
                    </div>
                  </CodePanel>
                  <CodePanel tabs={["gno"]} copy={`if !stiles.IsVerified(target) {\n\tpanic("NOT_VERIFIED: " + stiles.StatusOf(target))\n}`}>
                    <pre className="code">
                      <span className="k">func</span> Enroll(cur realm, target string) {"{"}{"\n"}
                      {"  "}<span className="k">if</span> !stiles.IsVerified(target) {"{"}{"\n"}
                      {"    "}panic(<span className="s">"NOT_VERIFIED: "</span> + stiles.StatusOf(target)){"\n"}
                      {"  }"}{"\n"}
                      {"  "}<span className="c">// …</span>{"\n"}
                      {"}"}
                    </pre>
                  </CodePanel>
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
