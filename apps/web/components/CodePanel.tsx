"use client";
import { useState } from "react";

/** A dark code panel with a label row and a copy button. */
export default function CodePanel({ label, tabs, right, copy, children }: {
  label?: string; tabs?: string[]; right?: React.ReactNode; copy?: string; children: React.ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="panel">
      <div className="panel-head">
        {tabs ? tabs.map((t, i) => <span key={t} className={"tab" + (i === 0 ? " on" : "")}>{t}</span>) : <span>{label}</span>}
        <span className="right">
          {right}
          {copy !== undefined && (
            <button className="copy" onClick={() => { navigator.clipboard?.writeText(copy); setCopied(true); setTimeout(() => setCopied(false), 1200); }}>
              {copied ? "Copied" : "Copy"}
            </button>
          )}
        </span>
      </div>
      {children}
    </div>
  );
}
