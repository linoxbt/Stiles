"use client";
import { useState } from "react";
import { config } from "@/lib/config";
import { callRealm, connectWallet, gnokeyCommand, readWallet, type TxResult } from "@/lib/wallet";

type Phase = "idle" | "awaiting" | "broadcasting" | "included" | "failed";

/**
 * The second step of every mutation (Simulate first, then confirm on-chain).
 * Shows the wallet states from spec 12.1 and, always, the gnokey equivalent.
 */
export default function SignAction({ label, pkgPath, func, args, onDone }: {
  label: string; pkgPath: string; func: string; args: string[]; onDone?: (r: TxResult) => void;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<TxResult | null>(null);
  const [msg, setMsg] = useState("");
  const [showCli, setShowCli] = useState(false);

  async function sign() {
    setMsg("");
    let w = await readWallet(config.chainId);
    if (w.kind === "disconnected") w = await connectWallet(config.chainId);
    if (w.kind === "none") { setMsg("No Adena wallet found. Use the gnokey command below."); setShowCli(true); return; }
    if (w.kind === "wrong-chain") { setMsg("Adena is on " + w.chainId + "; switch it to " + config.chainId + "."); return; }
    if (w.kind !== "connected") { setMsg("Connect a wallet first."); return; }
    setPhase("awaiting");
    const r = await callRealm(w.address, pkgPath, func, args);
    setPhase(r.ok ? "included" : "failed");
    setResult(r);
    onDone?.(r);
  }

  return (
    <div>
      <div className="row">
        <button className="btn" onClick={sign} disabled={phase === "awaiting" || phase === "broadcasting"}>
          {phase === "awaiting" ? "Awaiting signature…" : phase === "broadcasting" ? "Broadcasting…" : label}
        </button>
        <button className="btn ghost" onClick={() => setShowCli(!showCli)}>{showCli ? "Hide" : "Show"} gnokey command</button>
      </div>
      {msg && <p className="small error">{msg}</p>}
      {result && result.ok && (
        <div className="banner st-ok" style={{ marginTop: 10 }}>
          <span className="dot" /><span className="word" style={{ fontSize: 16 }}>Included</span>
          <code className="small">tx {result.hash}</code>{result.height ? <code className="small side">height {result.height}</code> : null}
        </div>
      )}
      {result && !result.ok && <div className="banner st-bad" style={{ marginTop: 10 }}><span className="dot" /><span>Failed: {result.error}</span></div>}
      {showCli && (
        <pre className="code panel" style={{ marginTop: 10, whiteSpace: "pre-wrap", wordBreak: "break-all" }}>{gnokeyCommand(pkgPath, func, args, config.chainId, config.rpc)}</pre>
      )}
    </div>
  );
}
