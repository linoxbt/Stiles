// Every address the app uses comes from the environment (see .env.example).
export const config = {
  chainId: process.env.NEXT_PUBLIC_CHAIN_ID ?? "dev",
  rpc: process.env.NEXT_PUBLIC_GNO_RPC ?? "http://127.0.0.1:26657",
  gnoweb: process.env.NEXT_PUBLIC_GNOWEB ?? "http://127.0.0.1:8888",
  stiles: process.env.NEXT_PUBLIC_STILES ?? "gno.land/r/stilesdev/stiles",
  demoV1: process.env.NEXT_PUBLIC_DEMO_V1 ?? "gno.land/r/stilesdev/tavernpoints/v1",
  demoV2: process.env.NEXT_PUBLIC_DEMO_V2 ?? "gno.land/r/stilesdev/tavernpoints/v2",
  vault: process.env.NEXT_PUBLIC_VAULT ?? "gno.land/r/stilesdev/tavernvault",
};

/** gnoweb URL for a realm path plus an optional Render argument. */
export function gnowebUrl(pkgPath: string, page = ""): string {
  const p = pkgPath.replace(/^gno\.land/, "");
  return config.gnoweb + p + (page ? ":" + page : "");
}
