// Read-only chain access: vm/qeval over Tendermint JSON-RPC, server side.
import { unstable_cache } from "next/cache.js";
import { config } from "./config";
import { gnoString, parseString } from "./qeval";
import { readableError } from "./errors";
import type { FindingView, Promises, RealmPage, RecordPage, RunView, Summary } from "./types";

export class ChainError extends Error {}

// The public RPC answers healthy reads in well under a second, but under load
// many requests hang, and one of its nodes can lag behind and say a package
// that exists is "not found". So a read is hedged: a new attempt starts every
// HEDGE_MS while earlier ones are still waiting, up to ATTEMPTS, and the first
// real answer wins. A "package not found" answer counts as a failed attempt.
const TIMEOUT_MS = 4_000;
const HEDGE_MS = 700;
const ATTEMPTS = 8;
const CACHE_MS = 5_000;
// If every attempt fails, the last good answer is served for up to 15 minutes:
// records only grow, so a slightly old page beats an error page.
const STALE_MS = 15 * 60_000;
const cache = new Map<string, { at: number; value: Promise<string> }>();
const lastGood = new Map<string, { at: number; text: string }>();

/** A failed attempt worth retrying: a lagging node or an unreachable RPC. */
class Transient extends Error {}

async function post(path: string, data: string, signal: AbortSignal): Promise<string> {
  const res = await fetch(config.rpc, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "abci_query",
      params: { path, data: Buffer.from(data).toString("base64") },
    }),
    cache: "no-store",
    signal,
  });
  if (res.status >= 500 || res.status === 429) throw new Transient(`HTTP ${res.status}`);
  if (!res.ok) throw new ChainError(`The RPC answered HTTP ${res.status}.`);
  const body = await res.json().catch(() => null);
  const base = body?.result?.response?.ResponseBase;
  if (!base) throw new Transient("unreadable response");
  if (base.Error) {
    const raw: string = base.Log || JSON.stringify(base.Error);
    if (/package not found|InvalidPkgPathError/.test(raw)) throw new Transient("package not found");
    console.error("[stiles] query failed:", data.slice(0, 200), "->", raw.split("\n")[0]);
    throw new ChainError(readableError(raw));
  }
  return Buffer.from(base.Data ?? "", "base64").toString("utf8");
}

/** Hedged attempts; resolves with the first answer, rejects once all have failed. */
function hedged(path: string, data: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const ctrls: AbortController[] = [];
    let started = 0, failed = 0, done = false, last: unknown = null, timer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => { done = true; clearTimeout(timer); for (const c of ctrls) c.abort(); };
    const launch = () => {
      if (done || started >= ATTEMPTS) return;
      started++;
      const c = new AbortController();
      ctrls.push(c);
      const t = setTimeout(() => c.abort(), TIMEOUT_MS);
      post(path, data, c.signal).then(
        (text) => { clearTimeout(t); if (!done) { finish(); resolve(text); } },
        (e) => {
          clearTimeout(t);
          if (done) return;
          if (e instanceof ChainError) { finish(); reject(e); return; } // the chain answered
          last = e; failed++;
          if (failed >= ATTEMPTS) { finish(); reject(last); return; }
          clearTimeout(timer); launch(); schedule(); // a failed attempt is replaced at once
        },
      );
    };
    const schedule = () => { if (!done && started < ATTEMPTS) timer = setTimeout(() => { launch(); schedule(); }, HEDGE_MS); };
    launch();
    schedule();
  });
}

/**
 * Reads also go through Next's data cache, which on Vercel is shared by every
 * server instance and survives restarts. An answer is fresh for REVALIDATE_S;
 * after that the cached answer is served at once and refreshed in the
 * background, and if the refresh fails the cached answer stays. So when the
 * public RPC is down, pages keep showing the last answers it gave.
 */
const REVALIDATE_S = 20;
const persisted = unstable_cache(async (path: string, data: string) => hedged(path, data), ["stiles-abci-v1"], {
  revalidate: REVALIDATE_S,
});

async function read(path: string, data: string): Promise<string> {
  try {
    return await persisted(path, data);
  } catch (e) {
    // Outside a Next server (unit tests, scripts) there is no data cache.
    if (e instanceof Error && /incrementalCache missing/.test(e.message)) return hedged(path, data);
    throw e;
  }
}

/**
 * One abci_query: hedged attempts, the shared data cache, a 5 s in-process
 * cache, and the last good answer (up to 15 min old) as a final fallback.
 */
async function abciQuery(path: string, data: string): Promise<string> {
  const key = path + "\n" + data;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  const value = read(path, data).then(
    (text) => {
      lastGood.set(key, { at: Date.now(), text });
      if (lastGood.size > 500) lastGood.delete(lastGood.keys().next().value as string);
      return text;
    },
    (e) => {
      if (e instanceof ChainError) throw e;
      console.error("[stiles] RPC unreachable after", ATTEMPTS, "attempts:", config.rpc, (e as Error)?.message);
      const old = lastGood.get(key);
      if (old && Date.now() - old.at < STALE_MS) return old.text;
      throw new ChainError("The chain's RPC at " + config.rpc + " did not answer. Try again in a moment.");
    },
  );
  cache.set(key, { at: Date.now(), value });
  value.catch(() => cache.delete(key)); // never cache a failure
  if (cache.size > 500) for (const [k, v] of cache) if (Date.now() - v.at >= CACHE_MS) cache.delete(k);
  return value;
}

/** Evaluates expr inside the Stiles realm, e.g. StatusOf(`path`). */
export function qeval(expr: string, pkg = config.stiles): Promise<string> {
  return abciQuery("vm/qeval", pkg + "." + expr);
}

export async function qevalString(expr: string, pkg = config.stiles): Promise<string> {
  return parseString(await qeval(expr, pkg));
}

/** A package path as Stiles accepts it in a page URL. */

async function json<T>(expr: string): Promise<T> {
  return JSON.parse(await qevalString(expr)) as T;
}

/** Every registered realm with its recent runs and records, in one query. */
/** One page of registered realms in path order (the chain caps a page at 50). */
export const realms = (from = 0, limit = 50) => json<RealmPage>(`RealmsJSON(${Math.max(0, Math.trunc(from))}, ${Math.min(50, Math.max(1, Math.trunc(limit)))})`);
/** A realm's record; never runs the realm's own code. */
export const summary = (path: string) => json<Summary>("SummaryJSON(" + gnoString(path) + ")");
/** The harness's promises under the active rules (runs harness code). */
export const promises = (path: string) => json<Promises>("PromisesJSON(" + gnoString(path) + ")");
/** Records [from, from+limit), oldest first. */
export const records = (path: string, from: number, limit: number) =>
  json<RecordPage>(`RecordsJSON(${gnoString(path)}, ${Math.max(1, from | 0)}, ${Math.min(100, Math.max(1, limit | 0))})`);
export const run = (id: string) => json<RunView | null>("RunJSON(" + gnoString(id) + ")");
export const finding = (id: string) => json<FindingView | null>("FindingJSON(" + gnoString(id) + ")");

/** The live audit: replays the realm's own ledger (runs the realm's getter). */
export const auditLive = (path: string) => qevalString("AuditLive(" + gnoString(path) + ", 0, 200)");

export const simulate = (path: string, scenario: string) =>
  qevalString("Simulate(" + gnoString(path) + ", " + gnoString(scenario) + ")");

/** The message of a failed read, for pages. */
export function messageOf(e: unknown): string {
  return e instanceof ChainError ? e.message : "Something went wrong reading the chain.";
}
