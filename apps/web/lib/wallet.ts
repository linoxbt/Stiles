"use client";
// Adena wallet access through its injected provider (AddEstablish,
// GetAccount, DoContract with a /vm.m_call message). Every action also shows
// the equivalent gnokey command, so nothing depends on the wallet.
import { DEFAULT_GAS, GAS, feeFor } from "./config";
import { readableError } from "./errors";
import { shellQuote } from "./qeval";

export type WalletState =
  | { kind: "loading" }         // not read yet (first render, before the extension answers)
  | { kind: "none" }            // no Adena installed
  | { kind: "disconnected" }
  | { kind: "wrong-chain"; address: string; chainId: string }
  | { kind: "connected"; address: string; chainId: string };

type AdenaResult<T> = { status: string; message?: string; data?: T };
type TxData = {
  hash?: string;
  height?: string | number;
  gasUsed?: string | number;
  gasWanted?: string | number;
  deliverTx?: { ResponseBase?: { Data?: string; Error?: unknown; Log?: string }; GasUsed?: string | number; GasWanted?: string | number };
};
type Adena = {
  AddEstablish(name: string): Promise<AdenaResult<unknown>>;
  GetAccount(): Promise<AdenaResult<{ address: string; chainId: string }>>;
  DoContract(tx: unknown): Promise<AdenaResult<TxData>>;
};

function adena(): Adena | null {
  return typeof window !== "undefined" ? ((window as unknown as { adena?: Adena }).adena ?? null) : null;
}

/** Every wallet change is broadcast, so the header chip and buttons agree. */
const EVENT = "stiles-wallet";
function announce(s: WalletState): WalletState {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent<WalletState>(EVENT, { detail: s }));
  return s;
}
export function onWalletChange(f: (s: WalletState) => void): () => void {
  const h = (e: Event) => f((e as CustomEvent<WalletState>).detail);
  window.addEventListener(EVENT, h);
  return () => window.removeEventListener(EVENT, h);
}

export async function readWallet(expectedChain: string): Promise<WalletState> {
  const a = adena();
  if (!a) return { kind: "none" };
  const acc = await a.GetAccount().catch(() => null);
  if (!acc || acc.status !== "success" || !acc.data) return { kind: "disconnected" };
  const { address, chainId } = acc.data;
  return chainId === expectedChain ? { kind: "connected", address, chainId } : { kind: "wrong-chain", address, chainId };
}

/** Asks Adena to connect this site; returns why not when it can't. */
export async function connectWallet(expectedChain: string): Promise<{ state: WalletState; error?: string }> {
  const a = adena();
  if (!a) return { state: announce({ kind: "none" }) };
  try {
    const r = await a.AddEstablish("Stiles");
    if (r && r.status !== "success" && !/ALREADY_CONNECTED/i.test(r.message ?? "") && !/already/i.test(r.message ?? "")) {
      return { state: announce(await readWallet(expectedChain)), error: "Adena didn't connect" + (r.message ? ": " + r.message : ".") };
    }
  } catch (e) {
    return { state: announce(await readWallet(expectedChain)), error: "Adena didn't connect: " + ((e as Error).message || "unknown error") };
  }
  return { state: announce(await readWallet(expectedChain)) };
}

export interface TxResult {
  ok: boolean;
  hash?: string;
  height?: string;
  gasUsed?: string;
  gasWanted: number;
  fee: number;
  /** The first run-N the call returned, when it returned one. */
  runId?: string;
  error?: string;
}

const atob64 = (s: string) => { try { return new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0))); } catch { return ""; } };

export function gasFor(func: string): number {
  return GAS[func] ?? DEFAULT_GAS;
}

export async function callRealm(caller: string, pkgPath: string, func: string, args: string[]): Promise<TxResult> {
  const gasWanted = gasFor(func);
  const fee = feeFor(gasWanted);
  const a = adena();
  if (!a) return { ok: false, gasWanted, fee, error: "Adena is not installed." };
  let res: AdenaResult<TxData>;
  try {
    res = await a.DoContract({
      messages: [{
        type: "/vm.m_call",
        // max_deposit "" lets the chain apply its default storage-deposit cap.
        value: { caller, send: "", max_deposit: "", pkg_path: pkgPath, func, args },
      }],
      gasFee: fee,
      gasWanted,
    });
  } catch (e) {
    return { ok: false, gasWanted, fee, error: readableError((e as Error).message) };
  }
  const d = res.data ?? {};
  const base = d.deliverTx?.ResponseBase;
  if (res.status !== "success" || (base && base.Error)) {
    return { ok: false, gasWanted, fee, hash: d.hash, error: readableError(base?.Log ?? res.message ?? "The transaction failed.") };
  }
  const out = base?.Data ? atob64(base.Data) : "";
  return {
    ok: true, gasWanted, fee, hash: d.hash, height: d.height?.toString(),
    gasUsed: (d.deliverTx?.GasUsed ?? d.gasUsed)?.toString(),
    runId: out.match(/run-[1-9][0-9]*/)?.[0],
  };
}

/** The same call as a gnokey command, shown next to every signing button. */
export function gnokeyCommand(pkgPath: string, func: string, args: string[], chainId: string, rpc: string): string {
  const gas = gasFor(func);
  return ["gnokey maketx call -pkgpath", pkgPath, "-func", func, ...args.flatMap((a) => ["-args", shellQuote(a)]),
    `-gas-wanted ${gas} -gas-fee ${feeFor(gas)}ugnot -broadcast`, "-chainid", chainId, "-remote", rpc, "<your-key>"].join(" ");
}

