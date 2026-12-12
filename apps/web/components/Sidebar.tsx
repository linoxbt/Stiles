"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { navItems } from "@/lib/nav";
import { Mark } from "./Logo";
import ThemeToggle from "./ThemeToggle";

// The app's navigation: a sidebar on the right. On wide screens it is always
// shown beside the page; on narrow ones the header's menu button slides it in.
const WIDE = "(min-width: 1200px)";

type Menu = { open: boolean; setOpen: (v: boolean) => void };
const MenuContext = createContext<Menu>({ open: false, setOpen: () => {} });

export function MenuProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return <MenuContext.Provider value={{ open, setOpen }}>{children}</MenuContext.Provider>;
}

function Icon({ d }: { d: React.ReactNode }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
  );
}

const icons: Record<string, React.ReactNode> = {
  "/realms": <path d="M4 5h16v5H4zM4 14h16v5H4z" />,
  "/records": <path d="M6 4h12v16H6zM9 8h6M9 12h6M9 16h4" />,
  "/verify": <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6zM9 12l2 2 4-4" />,
  "/docs": <path d="M5 4h9l5 5v11H5zM14 4v5h5" />,
};

/** The header button that opens the sidebar on narrow screens. */
export function MenuButton() {
  const { open, setOpen } = useContext(MenuContext);
  return (
    <button className="iconbtn menu-btn" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} aria-controls="sidebar">
      <Icon d={<path d="M4 7h16M4 12h16M4 17h16" />} />
    </button>
  );
}

export default function Sidebar({ gnoweb, chainId }: { gnoweb: string; chainId: string }) {
  const { open, setOpen } = useContext(MenuContext);
  const [wide, setWide] = useState(true);
  const path = usePathname();
  const panel = useRef<HTMLElement>(null);

  useEffect(() => {
    const m = matchMedia(WIDE);
    const sync = () => { setWide(m.matches); if (m.matches) setOpen(false); };
    sync();
    m.addEventListener("change", sync);
    return () => m.removeEventListener("change", sync);
  }, [setOpen]);
  useEffect(() => { setOpen(false); }, [path, setOpen]);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // A modal drawer: Escape closes it and Tab cycles inside it.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); return; }
      if (e.key !== "Tab" || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")];
      if (items.length === 0) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    panel.current?.querySelector<HTMLElement>("a, button")?.focus();
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      document.querySelector<HTMLElement>(".menu-btn")?.focus();
    };
  }, [open, setOpen]);

  const hidden = !wide && !open; // a closed drawer is out of reach, not just out of sight
  return (
    <>
      <div className={"sidebar-backdrop" + (open ? " open" : "")} onClick={() => setOpen(false)} aria-hidden="true" />
      <aside id="sidebar" ref={panel} className={"sidebar" + (open ? " open" : "")} aria-label="App navigation" aria-hidden={hidden || undefined} inert={hidden}
        role={!wide && open ? "dialog" : undefined} aria-modal={!wide && open ? true : undefined}>
        <div className="sidebar-top">
          <Link href="/" className="sidebar-brand" aria-label="Stiles home"><Mark size={26} /><span>Stiles</span></Link>
          <button className="iconbtn" onClick={() => setOpen(false)} aria-label="Close menu">
            <Icon d={<path d="M6 6l12 12M18 6L6 18" />} />
          </button>
        </div>
        <nav className="sidebar-nav">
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
          <Link href="/">
            <Icon d={<path d="M4 11l8-7 8 7v9H4zM10 20v-6h4v6" />} /><span>Back to the home page</span>
          </Link>
        </nav>
        <div className="sidebar-foot">
          <span className="chip live" title="The chain this app reads and signs for">{chainId}</span>
          <ThemeToggle />
        </div>
      </aside>
    </>
  );
}
