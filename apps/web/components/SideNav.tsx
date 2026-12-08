import Link from "next/link";

export interface SideGroup { label: string; items: { href: string; label: string; key: string; external?: boolean }[] }

/** A docs-style sidebar whose items are separate pages; the current one is marked. */
export default function SideNav({ groups, current }: { groups: SideGroup[]; current: string }) {
  return (
    <aside className="side">
      {groups.map((g) => (
        <div key={g.label} style={{ display: "contents" }}>
          <div className="group">{g.label}</div>
          {g.items.map((it) => it.external
            ? <a key={it.key} href={it.href}>{it.label} ↗</a>
            : <Link key={it.key} href={it.href} className={it.key === current ? "current" : ""} aria-current={it.key === current ? "page" : undefined}>{it.label}</Link>)}
        </div>
      ))}
    </aside>
  );
}
