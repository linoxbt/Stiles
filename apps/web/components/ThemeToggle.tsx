"use client";
import { useEffect, useState } from "react";

/** Flips the theme on <html>. Every toggle follows that attribute, so copies stay in step. */
export default function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setDark(root.dataset.theme === "dark");
    sync();
    const watch = new MutationObserver(sync);
    watch.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => watch.disconnect();
  }, []);
  function flip() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("stiles-theme", next); } catch {}
  }
  return (
    <button className="iconbtn" onClick={flip} aria-label="Dark mode" aria-pressed={dark} title="Toggle dark mode">
      {dark ? "☀" : "☾"}
    </button>
  );
}
