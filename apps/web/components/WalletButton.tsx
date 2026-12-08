"use client";
import { useEffect, useState } from "react";
import { config } from "@/lib/config";
import { connectWallet, readWallet, type WalletState } from "@/lib/wallet";

export default function WalletButton() {
  const [state, setState] = useState<WalletState>({ kind: "disconnected" });
  useEffect(() => { readWallet(config.chainId).then(setState); }, []);
  switch (state.kind) {
    case "none":
      return <span className="chip" title="Install Adena to sign; everything is readable without it">read-only</span>;
    case "connected":
      return <span className="chip">{state.address.slice(0, 8)}…{state.address.slice(-4)}</span>;
    case "wrong-chain":
      return <span className="chip error">switch Adena to {config.chainId}</span>;
    default:
      return <button className="btn" onClick={() => connectWallet(config.chainId).then(setState)}>Connect wallet</button>;
  }
}
