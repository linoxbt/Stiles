"use client";
import { useEffect, useState } from "react";

export default function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(document.documentElement.dataset.theme === "dark"); }, []);
  function flip() {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    try { localStorage.setItem("stiles-theme", next ? "dark" : "light"); } catch {}
  }
  return (
    <button className="iconbtn" onClick={flip} aria-label="Toggle dark mode" title="Toggle dark mode">
      {dark ? "☀" : "☾"}
    </button>
  );
}
