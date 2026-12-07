"use client";
import { useEffect, useState } from "react";
import { config } from "@/lib/config";
import { connectWallet, readWallet, type WalletState } from "@/lib/wallet";

export default function WalletButton() {
  const [state, setState] = useState<WalletState>({ kind: "disconnected" });
  useEffect(() => { readWallet(config.chainId).then(setState); }, []);
  switch (state.kind) {
    case "none":
      return <span className="small muted">Read-only (no Adena wallet)</span>;
    case "connected":
      return <span className="small mono">{state.address.slice(0, 8)}…{state.address.slice(-4)}</span>;
    case "wrong-chain":
      return <span className="small error">Wrong chain: switch Adena to {config.chainId}</span>;
    default:
      return <button className="btn secondary" onClick={() => connectWallet(config.chainId).then(setState)}>Connect wallet</button>;
  }
}
