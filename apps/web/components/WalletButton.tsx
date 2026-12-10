"use client";
import { useEffect, useState } from "react";
import { config } from "@/lib/config";
import { connectWallet, onWalletChange, readWallet, type WalletState } from "@/lib/wallet";

/** The header chip: reads Adena once, then follows every wallet change. */
export default function WalletButton() {
  const [state, setState] = useState<WalletState>({ kind: "loading" });
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    readWallet(config.chainId).then((s) => { if (live) setState(s); });
    const off = onWalletChange((s) => { setState(s); setError(""); });
    return () => { live = false; off(); };
  }, []);
  async function connect() {
    const r = await connectWallet(config.chainId);
    setState(r.state);
    setError(r.error ?? "");
  }
  switch (state.kind) {
    case "loading":
      return <span className="chip" aria-hidden="true" style={{ visibility: "hidden" }}>wallet</span>;
    case "none":
      return <span className="chip" title="Install Adena to sign; everything is readable without it">read-only</span>;
    case "connected":
      return <span className="chip" title={state.address}>{state.address.slice(0, 8)}…{state.address.slice(-4)}</span>;
    case "wrong-chain":
      return <span className="chip error" title={"Adena is on " + state.chainId}>switch Adena to {config.chainId}</span>;
    default:
      return <button className="btn" onClick={connect} title={error || undefined}>{error ? "Retry wallet" : "Connect wallet"}</button>;
  }
}
