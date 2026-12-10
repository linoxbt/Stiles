"use client";
import { useEffect, useState } from "react";
import { evidenceHash, verifyChain, type HashedRecord } from "@/lib/hashes";

/** Recomputes the record hash chain of the records shown, in the browser. */
export function RecordChainCheck({ realm, records, total, from }: { realm: string; records: HashedRecord[]; total: number; from: number }) {
  const [res, setRes] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    if (records.length === 0) { setRes(null); return; }
    verifyChain(realm, records).then((r) => {
      const to = from + records.length - 1;
      const rest = from > 1 ? ` Record ${from} links to record ${from - 1}, which is on the next page.` : " Record 1 starts the chain.";
      setRes(r.ok
        ? { ok: true, text: `Recomputed in your browser: records ${from}–${to} of ${total} hash correctly and each links to the one before.${rest}` }
        : { ok: false, text: "Mismatch: " + r.error });
    });
  }, [realm, records, total, from]);
  if (!res) return records.length ? <p className="small muted">checking…</p> : null;
  return <p className={"small mono " + (res.ok ? "ok-text" : "error")} role={res.ok ? undefined : "alert"}>{res.ok ? "✓ " : "✕ "}{res.text}</p>;
}

/** Recomputes a run's evidence hash from its trace. */
export function EvidenceCheck({ trace, suiteVersion, expected }: { trace: string; suiteVersion: number; expected: string }) {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => { evidenceHash(trace, suiteVersion).then((h) => setOk(h === expected)); }, [trace, suiteVersion, expected]);
  if (ok === null) return <span className="small muted">recomputing…</span>;
  return ok
    ? <span className="small mono ok-text">✓ recomputed from the trace in your browser: matches</span>
    : <span className="small mono error" role="alert">✕ recomputed hash does NOT match</span>;
}
