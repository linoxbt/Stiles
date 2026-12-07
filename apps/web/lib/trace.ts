// Parsing of Stiles trace text (r/stiles formatTrace), shared by server and browser.

export interface TraceRow {
  step: number;
  height: number;
  action: string;
  wait: boolean;
  ok: boolean;
  error: string;
  failed: string[];
  detail: string;
}

export interface Trace {
  header: Record<string, string>; // realm, engine, harness, rules, scenario
  rows: TraceRow[];
  verdict: string;
}

export function parseTrace(text: string): Trace {
  const header: Record<string, string> = {};
  const rows: TraceRow[] = [];
  let verdict = "";
  for (const line of text.split("\n")) {
    if (line.startsWith("step ")) {
      rows.push(parseStep(line));
    } else if (line.startsWith("verdict ")) {
      verdict = line.slice("verdict ".length);
    } else {
      const sp = line.indexOf(" ");
      if (sp > 0) header[line.slice(0, sp)] = line.slice(sp + 1);
    }
  }
  return { header, rows, verdict };
}

function parseStep(line: string): TraceRow {
  // "step N h=H <action> -> <result>[ | FAIL A,B | detail]" or "step N h=H wait K"
  const m = line.match(/^step (\d+) h=(\d+) (.*)$/);
  if (!m) throw new Error("bad trace line: " + line);
  const step = Number(m[1]);
  const height = Number(m[2]);
  const rest = m[3];
  if (rest.startsWith("wait ")) {
    return { step, height, action: rest, wait: true, ok: true, error: "", failed: [], detail: "" };
  }
  const arrow = rest.indexOf(" -> ");
  const action = arrow >= 0 ? rest.slice(0, arrow) : rest;
  let result = arrow >= 0 ? rest.slice(arrow + 4) : "";
  let failed: string[] = [];
  let detail = "";
  const parts = result.split(" | ");
  if (parts.length >= 3 && parts[1].startsWith("FAIL ")) {
    result = parts[0];
    failed = parts[1].slice(5).split(",");
    detail = parts.slice(2).join(" | ");
  }
  const ok = result === "ok";
  return { step, height, action, wait: false, ok, error: ok ? "" : result.replace(/^rejected: /, ""), failed, detail };
}

/** Invariant columns in first-failure order, then the rest. */
export function invariantColumns(rows: TraceRow[], all: string[]): string[] {
  const seen: string[] = [];
  for (const r of rows) for (const f of r.failed) if (!seen.includes(f)) seen.push(f);
  for (const a of all) if (!seen.includes(a)) seen.push(a);
  return seen;
}
