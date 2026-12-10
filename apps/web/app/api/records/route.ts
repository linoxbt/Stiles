import { NextResponse } from "next/server";
import { messageOf, records } from "@/lib/gno";
import { PATH_RE } from "@/lib/ids";
import { allow } from "@/lib/limit";
import type { RecordItem } from "@/lib/types";

// Exports a realm's whole hash-linked history as JSON, oldest first, so it
// can be verified offline. Reads 100 records per query.
export async function GET(req: Request) {
  if (!allow(req, "records", 10)) return NextResponse.json({ error: "Too many exports; wait a minute." }, { status: 429 });
  const path = new URL(req.url).searchParams.get("path") ?? "";
  if (!PATH_RE.test(path)) return NextResponse.json({ error: "That is not a realm path." }, { status: 400 });
  try {
    const all: RecordItem[] = [];
    let total = 1;
    for (let from = 1; from <= total && all.length < 10_000; from += 100) {
      const page = await records(path, from, 100);
      total = page.total;
      all.push(...page.records);
    }
    const name = path.replace(/[^A-Za-z0-9]+/g, "-") + "-records.json";
    return new NextResponse(JSON.stringify({ realm: path, total, records: all }, null, 2), {
      headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="${name}"` },
    });
  } catch (e) {
    return NextResponse.json({ error: messageOf(e) }, { status: 422 });
  }
}
