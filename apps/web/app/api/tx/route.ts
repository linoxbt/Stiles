import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { allow } from "@/lib/limit";

// The return value of a confirmed transaction, by hash: a fallback for wallets
// that don't hand the receipt back. Read-only; the hash is checked first.
export async function GET(req: Request) {
  if (!allow(req, "tx", 30)) return NextResponse.json({ error: "Too many lookups; wait a minute." }, { status: 429 });
  const hash = new URL(req.url).searchParams.get("hash") ?? "";
  let hex: string;
  try {
    hex = /^[0-9a-fA-F]{64}$/.test(hash) ? hash.toLowerCase() : Buffer.from(hash, "base64").toString("hex");
  } catch {
    hex = "";
  }
  if (hex.length !== 64) return NextResponse.json({ error: "That is not a transaction hash." }, { status: 400 });
  try {
    const res = await fetch(config.rpc + "/tx?hash=0x" + hex, { cache: "no-store", signal: AbortSignal.timeout(5_000) });
    const body = await res.json().catch(() => null);
    const base = body?.result?.tx_result?.ResponseBase;
    if (!base) return NextResponse.json({ error: "Not found yet." }, { status: 404 });
    if (base.Error) return NextResponse.json({ error: "The transaction failed." }, { status: 422 });
    return NextResponse.json({ data: Buffer.from(base.Data ?? "", "base64").toString("utf8").slice(0, 2000) });
  } catch {
    return NextResponse.json({ error: "The RPC did not answer." }, { status: 503 });
  }
}
