"use client";
import { useEffect, useRef, useState } from "react";
import { config } from "@/lib/config";
import { connectWallet, onWalletChange, readWallet, watchAdena, type WalletState } from "@/lib/wallet";

/**
 * The header chip. Adena injects itself some time after the page loads, so
 * the chip reads it again on load, a few seconds later, and on every click,
 * and then follows Adena's own account and network events.
 */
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
    const check = () => readWallet(config.chainId).then((s) => {
      if (!live) return;
      setState(s);
      if (s.kind !== "none") watchAdena(config.chainId);
    });
    check();
    const timers = [setTimeout(check, 1_000), setTimeout(check, 3_000)];
    window.addEventListener("load", check);
    const off = onWalletChange((s) => { setState(s); setError(""); });
    return () => { live = false; off(); timers.forEach(clearTimeout); window.removeEventListener("load", check); };
  }, []);
  async function connect() {
    setError("");
    const r = await connectWallet(config.chainId);
    setState(r.state);
    setError(r.error ?? "");
  }
  async function noneClicked() {
    const s = await readWallet(config.chainId); // Adena may have loaded since
    if (s.kind !== "none") { setState(s); watchAdena(config.chainId); if (s.kind === "disconnected") await connect(); return; }
    setHelp((h) => !h);
  }
  switch (state.kind) {
    case "loading":
      return <span className="chip" aria-hidden="true" style={{ visibility: "hidden" }}>wallet</span>;
    case "none":
      // No Adena in this browser. Reading never needs a wallet; signing a run does.
      return (
        <span className="wallet-wrap" ref={box}>
          <button className="btn small" onClick={noneClicked} aria-expanded={help} aria-controls="wallet-help">Connect wallet</button>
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
      return <span className="chip addr" title={state.address}>{state.address.slice(0, 8)}…{state.address.slice(-4)}</span>;
    case "wrong-chain":
      return <span className="chip error" title={"Adena is on " + state.chainId}>switch Adena to {config.chainId}</span>;
    default:
      return (
        <span className="wallet-wrap">
          <button className="btn small" onClick={connect} aria-describedby={error ? "wallet-error" : undefined}>{error ? "Retry wallet" : "Connect wallet"}</button>
          {error && <span id="wallet-error" className="card wallet-pop error small" role="alert">{error}</span>}
        </span>
      );
  }
}
