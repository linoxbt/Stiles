import Link from "next/link";
import SideNav from "./SideNav";

const groups = [
  { label: "Docs", items: [{ key: "index", label: "Overview", href: "/docs" }] },
  { label: "Guides", items: [
    { key: "consume", label: "Consume verification", href: "/docs/consume" },
    { key: "integrate", label: "Be verified", href: "/docs/integrate" },
    { key: "lifecycle", label: "Lifecycle", href: "/docs/lifecycle" },
  ] },
  { label: "Try it", items: [
    { key: "verify", label: "Verify a realm", href: "/verify" },
    { key: "realms", label: "See the realms", href: "/realms" },
  ] },
];

const order = ["index", "consume", "integrate", "lifecycle"];
const titles: Record<string, string> = { index: "Overview", consume: "Consume verification", integrate: "Be verified", lifecycle: "Lifecycle" };
const hrefs: Record<string, string> = { index: "/docs", consume: "/docs/consume", integrate: "/docs/integrate", lifecycle: "/docs/lifecycle" };

/** One docs page: its own header, the shared sidebar, and a link to the next guide. */
export default function DocsShell({ current, eyebrow, title, lead, children }: {
  current: string; eyebrow: string; title: string; lead: string; children: React.ReactNode;
}) {
  const i = order.indexOf(current);
  const next = i >= 0 && i < order.length - 1 ? order[i + 1] : null;
  return (
    <main>
      <div className="page-head">
        <div className="wrap">
          <div className="crumbs">{current === "index" ? <span>Docs</span> : <><Link href="/docs">Docs</Link><span>/</span><span>{titles[current]}</span></>}</div>
          <div className="eyebrow" style={{ marginTop: 14 }}>{eyebrow}</div>
          <h1 className="title" style={{ margin: "10px 0 12px" }}>{title}</h1>
          <p className="lead" style={{ marginTop: 0 }}>{lead}</p>
        </div>
      </div>
      <div className="wrap docs" style={{ paddingTop: 40 }}>
        <SideNav groups={groups} current={current} />
        <div>
          {children}
          {next && <Link href={hrefs[next]} className="next-link link-accent"><span className="muted small">Next</span><span>{titles[next]} →</span></Link>}
        </div>
      </div>
    </main>
  );
}
