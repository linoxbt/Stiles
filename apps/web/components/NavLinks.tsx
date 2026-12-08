"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Top navigation: one independent page per item, the current one marked. */
export default function NavLinks({ gnoweb }: { gnoweb: string }) {
  const path = usePathname();
  const items: [string, string, (p: string) => boolean][] = [
    ["/realms", "Realms", (p) => p.startsWith("/realms") || p.startsWith("/r/")],
    ["/records", "Records", (p) => p.startsWith("/records") || p.startsWith("/runs/")],
    ["/verify", "Verify", (p) => p.startsWith("/verify")],
    ["/docs", "Docs", (p) => p.startsWith("/docs")],
  ];
  return (
    <nav>
      {items.map(([href, label, active]) => (
        <Link key={href} href={href} className={active(path) ? "active" : ""} aria-current={active(path) ? "page" : undefined}>{label}</Link>
      ))}
      <a href={gnoweb}>gnoweb ↗</a>
    </nav>
  );
}
