import { PKG_RE } from "./ids";

// Every address the app uses comes from the environment (see .env.example).
// next.config.mjs refuses a production build without NEXT_PUBLIC_STILES, so a
// deploy can never silently read the dev namespace below.
export const config = {
  chainId: process.env.NEXT_PUBLIC_CHAIN_ID ?? "dev",
  rpc: process.env.NEXT_PUBLIC_GNO_RPC ?? "http://127.0.0.1:26657",
  gnoweb: process.env.NEXT_PUBLIC_GNOWEB ?? "http://127.0.0.1:8888",
  stiles: process.env.NEXT_PUBLIC_STILES ?? "gno.land/r/stilesdev/stiles",
};

/** gnoweb URL for a package path plus an optional Render argument. Anything
 *  that is not a plain gno.land package path links to gnoweb's home instead:
 *  declared paths come from realms, and must never steer a link off-site. */
export function gnowebUrl(pkgPath: string, page = ""): string {
  if (!PKG_RE.test(pkgPath)) return config.gnoweb;
  const p = pkgPath.replace(/^gno\.land/, "");
  return config.gnoweb + p + (page ? ":" + page : "");
}

/** Gas each call may use, measured on an in-memory node with headroom. Run
 *  replays one scenario; RunSuite and ConfirmSuccessor replay the whole suite. */
export const GAS: Record<string, number> = {
  Run: 150_000_000, RunSuite: 2_000_000_000, // 10 scenarios of 32 steps: 1.55B measured
  ConfirmSuccessor: 1_000_000_000,
  RecordLiveAudit: 300_000_000, // 100 records: ~110M measured; a slow getter costs more
  AddToSuite: 150_000_000,
};
export const DEFAULT_GAS = 100_000_000;

/** Onyx's minimum gas price is 1ugnot per 1,000 gas; pay exactly that. */
export function feeFor(gasWanted: number): number {
  return Math.ceil(gasWanted / 1000);
}
