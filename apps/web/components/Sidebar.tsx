"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { navItems } from "./NavLinks";
import { Mark } from "./Logo";
import ThemeToggle from "./ThemeToggle";

const icons: Record<string, React.ReactNode> = {
  "/realms": <path d="M4 5h16v5H4zM4 14h16v5H4z" />,
  "/records": <path d="M6 4h12v16H6zM9 8h6M9 12h6M9 16h4" />,
  "/verify": <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6zM9 12l2 2 4-4" />,
  "/docs": <path d="M5 4h9l5 5v11H5zM14 4v5h5" />,
};

function Icon({ d }: { d: React.ReactNode }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
  );
}

/**
 * The narrow-screen navigation: a hamburger that slides a sidebar in from the
 * left, like Claude.ai's. It renders at the body (the header's blur would
 * otherwise contain a fixed panel). Closes on a link, the backdrop, the close button or Escape.
 */
export default function Sidebar({ gnoweb, chainId }: { gnoweb: string; chainId: string }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const path = usePathname();
  const panel = useRef<HTMLElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    panel.current?.querySelector<HTMLElement>("a, button")?.focus();
    const back = opener.current;
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); back?.focus(); };
  }, [open]);

  return (
    <>
      <button ref={opener} className="iconbtn menu-btn" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} aria-controls="sidebar">
        <Icon d={<path d="M4 7h16M4 12h16M4 17h16" />} />
      </button>
      {mounted && createPortal(<>
      <div className={"sidebar-backdrop" + (open ? " open" : "")} onClick={() => setOpen(false)} aria-hidden="true" />
      <aside id="sidebar" ref={panel} className={"sidebar" + (open ? " open" : "")} aria-label="Menu" aria-hidden={!open} inert={!open}>
        <div className="sidebar-top">
          <Link href="/" className="sidebar-brand" aria-label="Stiles home"><Mark size={26} /><span>Stiles</span></Link>
          <button className="iconbtn" onClick={() => setOpen(false)} aria-label="Close menu">
            <Icon d={<path d="M6 6l12 12M18 6L6 18" />} />
          </button>
        </div>
        <nav className="sidebar-nav">
          <Link href="/" className={path === "/" ? "current" : ""} aria-current={path === "/" ? "page" : undefined}>
            <Icon d={<path d="M4 11l8-7 8 7v9H4zM10 20v-6h4v6" />} /><span>Home</span>
          </Link>
          {navItems.map((i) => {
            const on = i.active(path);
            return (
              <Link key={i.href} href={i.href} className={on ? "current" : ""} aria-current={on ? "page" : undefined}>
                <Icon d={icons[i.href]} />
                <span>{i.label}<small>{i.hint}</small></span>
              </Link>
            );
          })}
          <div className="sidebar-label">On chain</div>
          <a href={gnoweb} target="_blank" rel="noreferrer">
            <Icon d={<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" />} /><span>Stiles on gnoweb</span>
          </a>
        </nav>
        <div className="sidebar-foot">
          <span className="chip live" title="The chain this app reads and signs for">{chainId}</span>
          <ThemeToggle />
        </div>
      </aside>
      </>, document.body)}
    </>
  );
}
