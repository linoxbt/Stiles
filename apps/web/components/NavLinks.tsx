"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string; hint: string; active: (p: string) => boolean };

/** The app's pages, shared by the header nav and the sidebar. */
export const navItems: NavItem[] = [
  { href: "/realms", label: "Realms", hint: "Who kept their promises", active: (p) => p.startsWith("/realms") || p.startsWith("/r/") },
  { href: "/records", label: "Records", hint: "The integrity log", active: (p) => p.startsWith("/records") || p.startsWith("/runs/") || p.startsWith("/findings/") },
  { href: "/verify", label: "Verify", hint: "Check one realm", active: (p) => p.startsWith("/verify") },
  { href: "/docs", label: "Docs", hint: "Guides for integrators", active: (p) => p.startsWith("/docs") },
];

/** Top navigation on wide screens: one independent page per item, the current one marked. */
export default function NavLinks({ gnoweb }: { gnoweb: string }) {
  const path = usePathname();
  return (
    <nav className="topnav">
      {navItems.map((i) => (
        <Link key={i.href} href={i.href} className={i.active(path) ? "active" : ""} aria-current={i.active(path) ? "page" : undefined}>{i.label}</Link>
      ))}
      <a href={gnoweb} target="_blank" rel="noreferrer">gnoweb ↗</a>
    </nav>
  );
}
