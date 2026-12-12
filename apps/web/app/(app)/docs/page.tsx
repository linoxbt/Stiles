import Link from "next/link";
import { config } from "@/lib/config";
import CodePanel from "@/components/CodePanel";
import DocsShell from "@/components/DocsShell";

export const metadata = { title: "Docs" };

const guides: [string, string, string, string][] = [
  ["/docs/consume", "Consume verification", "One read before you route value: IsVerified, every other read, and what each status means.", "For vaults, launchpads, front ends"],
  ["/docs/integrate", "Be verified", "Put logic in a /p/ engine, add a harness beside it, register from the realm. About 120 lines.", "For realm developers"],
  ["/docs/lifecycle", "Lifecycle", "How statuses change: rule changes with public notice, challenges, and fixing a bug with a successor.", "For everyone"],
];

export default function Docs() {
  return (
    <DocsShell current="index" eyebrow="Documentation" title="Everything you need to integrate Stiles." lead="Two surfaces: consume a verdict with one read, or make your realm verifiable with one harness file.">
      <div className="grid3">
        {guides.map(([href, title, d, who]) => (
          <Link key={href} href={href} className="card stat">
            <span className="eyebrow" style={{ color: "var(--muted)" }}>{who}</span>
            <span className="h3">{title}</span>
            <span className="muted small">{d}</span>
            <span className="link-accent">Read the guide →</span>
          </Link>
        ))}
      </div>
      <section className="section">
        <div className="eyebrow">Start here</div>
        <h2 className="h2" style={{ margin: "8px 0 14px" }}>The whole integration, for a consumer.</h2>
        <CodePanel tabs={["gno"]} copy={`if !stiles.IsVerified(target) {\n\tpanic("NOT_VERIFIED: " + stiles.StatusOf(target))\n}`}>
          <pre className="code">
            <span className="k">import</span> <span className="s">"{config.stiles}"</span>{"\n\n"}
            <span className="k">if</span> !stiles.IsVerified(target) {"{"}{"\n"}
            {"  "}panic(<span className="s">"NOT_VERIFIED: "</span> + stiles.StatusOf(target)){"\n"}
            {"}"}
          </pre>
        </CodePanel>
      </section>
    </DocsShell>
  );
}
