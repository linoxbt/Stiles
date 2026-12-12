"use client";
import { useState } from "react";

/** A dark code panel with a label row and a copy button. */
export default function CodePanel({ label, tabs, right, copy, children }: {
  label?: string; tabs?: string[]; right?: React.ReactNode; copy?: string; children: React.ReactNode;
}) {
  const [copied, setCopied] = useState<"" | "ok" | "fail">("");
  async function doCopy() {
    try {
      if (!navigator.clipboard) throw new Error("no clipboard");
      await navigator.clipboard.writeText(copy ?? "");
      setCopied("ok");
    } catch {
      setCopied("fail"); // e.g. an insecure context or a denied permission
    }
    setTimeout(() => setCopied(""), 1600);
  }
  return (
    <div className="panel">
      <div className="panel-head">
        {tabs ? tabs.map((t, i) => <span key={t} className={"tab" + (i === 0 ? " on" : "")}>{t}</span>) : <span>{label}</span>}
        <span className="right">
          {right}
          {copy !== undefined && (
            <button className="copy" onClick={doCopy} aria-live="polite">
              {copied === "ok" ? "Copied" : copied === "fail" ? "Copy failed; select the text" : "Copy"}
            </button>
          )}
        </span>
      </div>
      {children}
    </div>
  );
}
