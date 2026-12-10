import { NextResponse } from "next/server";
import { messageOf, simulate } from "@/lib/gno";
import { PATH_RE } from "@/lib/ids";
import { allow } from "@/lib/limit";

// Free preview: proxies Stiles.Simulate through vm/qeval. Read-only; only
// this one expression is ever built, from a checked path and a scenario.
export async function POST(req: Request) {
  if (!allow(req, "simulate", 30)) return NextResponse.json({ error: "Too many previews; wait a minute." }, { status: 429 });
  if (Number(req.headers.get("content-length") ?? 0) > 4096) return NextResponse.json({ error: "Request too large." }, { status: 413 });
  const body = await req.text(); // also caps bodies sent without a length
  if (body.length > 4096) return NextResponse.json({ error: "Request too large." }, { status: 413 });
  let input: { path?: unknown; scenario?: unknown };
  try {
    input = JSON.parse(body) ?? {};
  } catch {
    return NextResponse.json({ error: "Send JSON: {\"path\": ..., \"scenario\": ...}" }, { status: 400 });
  }
  const { path, scenario } = input;
  if (typeof path !== "string" || !PATH_RE.test(path)) {
    return NextResponse.json({ error: "That is not a realm path." }, { status: 400 });
  }
  if (typeof scenario !== "string" || !scenario.trim() || Buffer.byteLength(scenario) > 2000 || scenario.includes("`")) {
    return NextResponse.json({ error: "Write a scenario of at most 2,000 bytes, steps separated by ;" }, { status: 400 });
  }
  try {
    return NextResponse.json({ trace: await simulate(path, scenario) });
  } catch (e) {
    return NextResponse.json({ error: messageOf(e) }, { status: 422 });
  }
}
