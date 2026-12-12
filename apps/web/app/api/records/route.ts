import { NextResponse } from "next/server";
import { messageOf, records } from "@/lib/gno";
import { PATH_RE } from "@/lib/ids";
import { allow } from "@/lib/limit";
import type { RecordItem } from "@/lib/types";

// Exports a realm's whole hash-linked history as JSON, oldest first, so it
// can be verified offline. Reads 100 records per query, a few queries at a
// time, and says so when the history is longer than one export holds.
const PAGE = 100;
const MAX = 10_000;
const PARALLEL = 4;

export async function GET(req: Request) {
  if (!allow(req, "records", 10)) return NextResponse.json({ error: "Too many exports; wait a minute." }, { status: 429 });
  const path = new URL(req.url).searchParams.get("path") ?? "";
  if (!PATH_RE.test(path)) return NextResponse.json({ error: "That is not a realm path." }, { status: 400 });
  try {
    const first = await records(path, 1, PAGE);
    const total = first.total;
    const starts: number[] = [];
    for (let from = 1 + PAGE; from <= Math.min(total, MAX); from += PAGE) starts.push(from);
    const pages: RecordItem[][] = [first.records];
    for (let i = 0; i < starts.length; i += PARALLEL) {
      const batch = await Promise.all(starts.slice(i, i + PARALLEL).map((f) => records(path, f, PAGE)));
      pages.push(...batch.map((p) => p.records));
    }
    const all = pages.flat();
    const name = path.replace(/[^A-Za-z0-9]+/g, "-") + "-records.json";
    return new NextResponse(JSON.stringify({ realm: path, total, exported: all.length, truncated: all.length < total, records: all }, null, 2), {
      headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="${name}"` },
    });
  } catch (e) {
    return NextResponse.json({ error: messageOf(e) }, { status: 422 });
  }
}
