"use client";
// Adena wallet access. [A] The call shapes follow Adena's injected-provider
// docs (AddEstablish, GetAccount, DoContract with a /vm.m_call message); they
// are re-checked on day 1 of Phase 4 against the live extension. Every action
// also shows the equivalent gnokey command, so nothing depends on the wallet.

export type WalletState =
  | { kind: "none" }            // no Adena installed
  | { kind: "disconnected" }
  | { kind: "wrong-chain"; address: string; chainId: string }
  | { kind: "connected"; address: string; chainId: string };

type Adena = {
  AddEstablish(name: string): Promise<{ status: string }>;
  GetAccount(): Promise<{ status: string; data?: { address: string; chainId: string } }>;
  DoContract(tx: unknown): Promise<{ status: string; message?: string; data?: { hash?: string; height?: string | number } }>;
};

function adena(): Adena | null {
  return typeof window !== "undefined" ? ((window as unknown as { adena?: Adena }).adena ?? null) : null;
}

export async function readWallet(expectedChain: string): Promise<WalletState> {
  const a = adena();
  if (!a) return { kind: "none" };
  const acc = await a.GetAccount().catch(() => null);
  if (!acc || acc.status !== "success" || !acc.data) return { kind: "disconnected" };
  const { address, chainId } = acc.data;
  return chainId === expectedChain ? { kind: "connected", address, chainId } : { kind: "wrong-chain", address, chainId };
}

export async function connectWallet(expectedChain: string): Promise<WalletState> {
  const a = adena();
  if (!a) return { kind: "none" };
  await a.AddEstablish("Stiles");
  return readWallet(expectedChain);
}

export interface TxResult { ok: boolean; hash?: string; height?: string; error?: string }

export async function callRealm(caller: string, pkgPath: string, func: string, args: string[], gasWanted = 200_000_000): Promise<TxResult> {
  const a = adena();
  if (!a) return { ok: false, error: "Adena is not installed" };
  type DoResult = Awaited<ReturnType<Adena["DoContract"]>>;
  const res: DoResult = await a.DoContract({
    messages: [{ type: "/vm.m_call", value: { caller, send: "", pkg_path: pkgPath, func, args } }],
    gasFee: 10_000_000,
    gasWanted,
  }).catch((e: Error): DoResult => ({ status: "failure", message: e.message }));
  if (res.status !== "success") return { ok: false, error: res.message ?? "transaction failed" };
  return { ok: true, hash: res.data?.hash, height: res.data?.height?.toString() };
}

/** The same call as a gnokey command, shown next to every signing button. */
export function gnokeyCommand(pkgPath: string, func: string, args: string[], chainId: string, rpc: string): string {
  const q = (s: string) => "'" + s.replace(/'/g, "'\\''") + "'";
  return ["gnokey maketx call -pkgpath", pkgPath, "-func", func, ...args.flatMap((a) => ["-args", q(a)]),
    "-gas-wanted 200000000 -gas-fee 10000000ugnot -broadcast", "-chainid", chainId, "-remote", rpc, "<your-key>"].join(" ");
}
