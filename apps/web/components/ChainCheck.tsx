"use client";
import { useEffect, useState } from "react";
import { evidenceHash, verifyChain, type HashedRecord } from "@/lib/hashes";

/** Recomputes the record hash chain in the browser. */
export function RecordChainCheck({ realm, records, total }: { realm: string; records: HashedRecord[]; total: number }) {
  const [res, setRes] = useState<string>("checking…");
  useEffect(() => {
    verifyChain(realm, records).then((r) =>
      setRes(r.ok ? `Recomputed in your browser: the newest ${r.checked} of ${total} records hash and link correctly.` : "MISMATCH: " + r.error));
  }, [realm, records, total]);
  return <p className={"small mono " + (res.startsWith("MISMATCH") ? "error" : "ok-text")}>{res.startsWith("MISMATCH") ? "✕ " : "✓ "}{res}</p>;
}

/** Recomputes a run's evidence hash from its trace. */
export function EvidenceCheck({ trace, suiteVersion, expected }: { trace: string; suiteVersion: number; expected: string }) {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => { evidenceHash(trace, suiteVersion).then((h) => setOk(h === expected)); }, [trace, suiteVersion, expected]);
  if (ok === null) return <span className="small muted">recomputing…</span>;
  return ok
    ? <span className="small mono ok-text">✓ recomputed from the trace in your browser: matches</span>
    : <span className="small mono error">✕ recomputed hash does NOT match</span>;
}
