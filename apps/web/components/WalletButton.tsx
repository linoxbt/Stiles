"use client";
import { useEffect, useRef, useState } from "react";
import { config } from "@/lib/config";
import { connectWallet, onWalletChange, readWallet, type WalletState } from "@/lib/wallet";

/** The header chip: reads Adena once, then follows every wallet change. */
export default function WalletButton() {
  const [state, setState] = useState<WalletState>({ kind: "loading" });
  const [error, setError] = useState("");
  const [help, setHelp] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!help) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setHelp(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setHelp(false); };
    document.addEventListener("mousedown", away);
    window.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); window.removeEventListener("keydown", esc); };
  }, [help]);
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
      // No Adena in this browser. Reading never needs a wallet; signing a run does.
      return (
        <span className="wallet-wrap" ref={box}>
          <button className="btn small" onClick={() => setHelp((h) => !h)} aria-expanded={help} aria-controls="wallet-help">Connect wallet</button>
          {help && (
            <span id="wallet-help" className="card wallet-pop" role="dialog" aria-label="Wallet needed">
              <strong>Adena wasn&apos;t found in this browser.</strong>
              <span>Every page reads the chain without a wallet. To run a scenario on chain or file a challenge, sign with Adena.</span>
              <span>On a computer, install the Adena extension and reload. On a phone, open this site in a browser that has Adena.</span>
              <a className="link-accent" href="https://www.adena.app" target="_blank" rel="noreferrer">Get Adena ↗</a>
            </span>
          )}
        </span>
      );
    case "connected":
      return <span className="chip" title={state.address}>{state.address.slice(0, 8)}…{state.address.slice(-4)}</span>;
    case "wrong-chain":
      return <span className="chip error" title={"Adena is on " + state.chainId}>switch Adena to {config.chainId}</span>;
    default:
      return <button className="btn" onClick={connect} title={error || undefined}>{error ? "Retry wallet" : "Connect wallet"}</button>;
  }
}
