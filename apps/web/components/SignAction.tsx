"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { config, feeFor } from "@/lib/config";
import { callRealm, connectWallet, gasFor, gnokeyCommand, readWallet, type TxResult } from "@/lib/wallet";

type Phase = "idle" | "connecting" | "awaiting" | "included" | "failed";

/**
 * The second step of every mutation (Simulate first, then confirm on-chain).
 * Shows the wallet states from spec 12.1, a receipt, and always the gnokey
 * equivalent. After inclusion the page re-reads the chain.
 */
export default function SignAction({ label, pkgPath, func, args, after, onDone }: {
  label: string; pkgPath: string; func: string; args: string[]; after?: string; onDone?: (r: TxResult) => void;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<TxResult | null>(null);
  const [msg, setMsg] = useState("");
  const [showCli, setShowCli] = useState(false);
  const gas = gasFor(func);

  async function sign() {
    setMsg(""); setResult(null);
    setPhase("connecting");
    try {
      let w = await readWallet(config.chainId);
      if (w.kind === "disconnected") {
        const c = await connectWallet(config.chainId);
        w = c.state;
        if (c.error) { setMsg(c.error); setPhase("idle"); return; }
      }
      if (w.kind === "none") { setMsg("No Adena wallet found. Use the gnokey command below."); setShowCli(true); setPhase("idle"); return; }
      if (w.kind === "wrong-chain") { setMsg("Adena is on " + w.chainId + "; switch it to " + config.chainId + " and try again."); setPhase("idle"); return; }
      if (w.kind !== "connected") { setMsg("Connect a wallet first."); setPhase("idle"); return; }
      setPhase("awaiting");
      const r = await callRealm(w.address, pkgPath, func, args);
      setResult(r);
      setPhase(r.ok ? "included" : "failed");
      onDone?.(r);
      if (r.ok) {
        // For the next 30 s this browser's page reads skip every cache, so it
        // shows the transaction it just made.
        document.cookie = "stiles_fresh=1; max-age=30; path=/; samesite=lax";
        if (r.runId) router.push("/runs/" + r.runId);
        else router.refresh();
      }
    } catch (e) {
      setMsg((e as Error).message || "The wallet call failed.");
      setPhase("failed");
    }
  }

  const busy = phase === "connecting" || phase === "awaiting";
  return (
    <div>
      <div className="row">
        <button className="btn" onClick={sign} disabled={busy} aria-busy={busy}>
          {phase === "connecting" ? "Connecting wallet…" : phase === "awaiting" ? "Waiting for Adena…" : label}
        </button>
        <button className="btn ghost" onClick={() => setShowCli(!showCli)} aria-expanded={showCli}>{showCli ? "Hide" : "Show"} gnokey command</button>
      </div>
      <p className="small muted" style={{ margin: "8px 0 0" }}>
        Up to {gas >= 1e9 ? (gas / 1e9).toLocaleString("en-US") + "B" : (gas / 1e6).toLocaleString("en-US") + "M"} gas, fee {(feeFor(gas) / 1e6).toLocaleString("en-US")} GNOT, plus the chain&apos;s storage deposit for the new records.
      </p>
      <div aria-live="polite">
        {phase === "awaiting" && (
          <p className="small" style={{ margin: "8px 0 0" }}>Approve the transaction in the Adena window. After you approve, Adena broadcasts it and waits for the block; this can take a few seconds.</p>
        )}
        {msg && <p className="small error" role="alert">{msg}</p>}
        {result && result.ok && (
          <div className="banner st-ok" style={{ marginTop: 10, flexWrap: "wrap" }}>
            <span className="dot" /><span className="word" style={{ fontSize: 16 }}>Included</span>
            {result.hash && <code className="small">tx {result.hash}</code>}
            {result.height && <code className="small">height {result.height}</code>}
            {result.gasUsed && <code className="small">gas {Number(result.gasUsed).toLocaleString()} of {result.gasWanted.toLocaleString()}</code>}
            {result.runId && <Link className="link-accent small banner-side" href={"/runs/" + result.runId}>{result.runId} →</Link>}
            {!result.runId && after && <Link className="link-accent small banner-side" href={after}>See the result →</Link>}
          </div>
        )}
        {result && !result.ok && (
          <div className="banner st-bad" style={{ marginTop: 10 }}>
            <span className="dot" /><span>Not included: {result.error}</span>
            {result.hash && <code className="small banner-side">tx {result.hash}</code>}
          </div>
        )}
      </div>
      {showCli && (
        <pre className="code panel" style={{ marginTop: 10, whiteSpace: "pre-wrap", wordBreak: "break-all" }}>{gnokeyCommand(pkgPath, func, args, config.chainId, config.rpc)}</pre>
      )}
    </div>
  );
}
