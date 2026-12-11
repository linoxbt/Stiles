export type NavItem = { href: string; label: string; hint: string; active: (p: string) => boolean };

/** The app's pages, listed in the sidebar. */
export const navItems: NavItem[] = [
  { href: "/realms", label: "Realms", hint: "Who kept their promises", active: (p) => p.startsWith("/realms") || p.startsWith("/r/") },
  { href: "/records", label: "Records", hint: "The integrity log", active: (p) => p.startsWith("/records") || p.startsWith("/runs/") || p.startsWith("/findings/") },
  { href: "/verify", label: "Verify", hint: "Check one realm", active: (p) => p.startsWith("/verify") },
  { href: "/docs", label: "Docs", hint: "Guides for integrators", active: (p) => p.startsWith("/docs") },
];
