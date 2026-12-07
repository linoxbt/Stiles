import { NextResponse } from "next/server";
import { simulate } from "@/lib/gno";

// Free preview: proxies Stiles.Simulate through vm/qeval. Read-only; only
// this one expression is ever built, from a path and a scenario.
export async function POST(req: Request) {
  const { path, scenario } = (await req.json().catch(() => ({}))) as { path?: string; scenario?: string };
  if (typeof path !== "string" || typeof scenario !== "string" || scenario.length > 2000) {
    return NextResponse.json({ error: "path and scenario (at most 2,000 bytes) are required" }, { status: 400 });
  }
  try {
    return NextResponse.json({ trace: await simulate(path, scenario) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 422 });
  }
}
