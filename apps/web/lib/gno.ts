// Read-only chain access: vm/qeval over Tendermint JSON-RPC, server side.
import { unstable_cache } from "next/cache.js";
import { config } from "./config";
import { gnoString, parseString } from "./qeval";
import { readableError } from "./errors";
import type { FindingView, Promises, RealmPage, RecordPage, RunView, Summary } from "./types";

export class ChainError extends Error {}

/** How fresh an answer is: when it was read, and whether it is a fallback. */
export type Freshness = { at: number; stale: boolean };

// The public RPC answers healthy reads in well under a second, but under load
// some requests hang, and one of its nodes can lag and answer that a package
// which exists is "not found". So a read is hedged: a second attempt starts
// after HEDGE_MS while the first is still waiting, up to ATTEMPTS in all, and
// the first real answer wins. A global cap bounds the load this server puts on
// the RPC however many pages are being rendered.
const TIMEOUT_MS = 4_000;
const HEDGE_MS = 1_000;
const ATTEMPTS = 3;
const MAX_INFLIGHT = 24;
const MAX_QUEUED = 200;
// Spec 8.3: a status is never older than 5 s, except a fallback that says so.
const LIVE_MS = 5_000;
// When the RPC can't be reached, the last good answer (up to 15 min old) is
// served and the page labels it stale.
const STALE_MS = 15 * 60_000;
// Answers that can't change (a run or finding that exists) stay longer in memory.
const IMMUTABLE_MS = 10 * 60_000;

/** A failed attempt worth retrying: a lagging node or an unreachable RPC. */
class Transient extends Error {}

let inflight = 0;
const queue: (() => void)[] = [];
async function slot(): Promise<() => void> {
  if (inflight >= MAX_INFLIGHT) {
    if (queue.length >= MAX_QUEUED) throw new Transient("too many queued reads");
    await new Promise<void>((r) => queue.push(r));
  }
  inflight++;
  return () => { inflight--; queue.shift()?.(); };
}

async function post(path: string, data: string, signal: AbortSignal): Promise<string> {
  const release = await slot();
  try {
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
      // Classify by the error's type, never by its text: the log echoes the
      // caller's own input (a scenario), which can contain any words.
      if (base.Error["@type"] === "/vm.InvalidPkgPathError") throw new Transient("package not found");
      const raw: string = base.Log || JSON.stringify(base.Error);
      console.error("[stiles] query failed:", data.slice(0, 200), "->", raw.split("\n")[0]);
      throw new ChainError(readableError(raw));
    }
    return Buffer.from(base.Data ?? "", "base64").toString("utf8");
  } finally {
    release();
  }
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

type Answer = { text: string; at: number };

/**
 * Answers are also kept in Next's data cache, which on Vercel is shared by
 * every server instance and survives restarts. Each entry carries the time it
 * was read, so a page never treats an old entry as fresh: it is only used as a
 * labelled fallback when the RPC can't be reached.
 */
const persisted = unstable_cache(async (path: string, data: string): Promise<Answer> => ({ text: await hedged(path, data), at: Date.now() }),
  ["stiles-abci-v2"], { revalidate: LIVE_MS / 1000 });

const memo = new Map<string, { at: number; ttl: number; value: Promise<Answer & { stale: boolean }> }>();
const lastGood = new Map<string, Answer>(); // least recently used first

function remember(key: string, a: Answer) {
  lastGood.delete(key);
  lastGood.set(key, a);
  if (lastGood.size > 500) lastGood.delete(lastGood.keys().next().value as string);
}

function unreachable(): ChainError {
  return new ChainError("The chain's RPC at " + config.rpc + " did not answer. Try again in a moment.");
}

async function load(path: string, data: string, maxAge: number, keep: (t: string) => boolean): Promise<Answer & { stale: boolean }> {
  const key = path + "\n" + data;
  let cached: Answer | null = null;
  let tried = false;
  try {
    cached = await persisted(path, data);
  } catch (e) {
    if (e instanceof ChainError) throw e;
    // Outside a Next server (unit tests, scripts) there is no data cache;
    // otherwise the cache's own read already failed, so don't repeat it.
    tried = !(e instanceof Error && /incrementalCache missing/.test(e.message));
  }
  const age = (a: Answer) => Date.now() - a.at;
  if (cached && (age(cached) <= maxAge || (keep(cached.text) && maxAge === Infinity))) {
    remember(key, cached);
    return { ...cached, stale: false };
  }
  if (!tried) {
    try {
      const fresh = { text: await hedged(path, data), at: Date.now() };
      remember(key, fresh);
      return { ...fresh, stale: false };
    } catch (e) {
      if (e instanceof ChainError) throw e;
    }
  }
  console.error("[stiles] RPC unreachable:", config.rpc);
  const mem = lastGood.get(key);
  const old = [cached, mem].filter((a): a is Answer => !!a).sort((a, b) => b.at - a.at)[0];
  if (old && age(old) < STALE_MS) return { ...old, stale: true };
  throw unreachable();
}

/**
 * One abci_query, at most maxAge old unless the RPC is down (then the answer
 * is marked stale). keep(text) marks answers that can never change.
 */
async function abciQuery(path: string, data: string, opts: { maxAge?: number; keep?: (t: string) => boolean } = {}): Promise<Answer & { stale: boolean }> {
  const keep = opts.keep ?? (() => false);
  const maxAge = Math.min(opts.maxAge ?? LIVE_MS, (await wantsFresh()) ? 0 : Infinity);
  const key = path + "\n" + data;
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < Math.min(hit.ttl, maxAge === 0 ? 1_000 : maxAge)) return hit.value;
  const value = load(path, data, maxAge, keep);
  const entry = { at: Date.now(), ttl: LIVE_MS, value };
  memo.set(key, entry);
  value.then((a) => { if (a.stale) entry.ttl = LIVE_MS; else if (keep(a.text)) entry.ttl = IMMUTABLE_MS; }, () => memo.delete(key));
  if (memo.size > 500) for (const [k, v] of memo) if (Date.now() - v.at >= v.ttl) memo.delete(k);
  return value;
}

/**
 * Right after a user's own transaction (SignAction sets a short-lived
 * cookie), every read goes to the chain so the page shows what they just did.
 */
async function wantsFresh(): Promise<boolean> {
  try {
    const { cookies } = await import("next/headers.js");
    return !!(await cookies()).get("stiles_fresh");
  } catch {
    return false; // outside a request
  }
}

/** Evaluates expr inside the Stiles realm, e.g. StatusOf(`path`). */
export async function qeval(expr: string, pkg = config.stiles): Promise<string> {
  return (await abciQuery("vm/qeval", pkg + "." + expr)).text;
}

export async function qevalString(expr: string, pkg = config.stiles): Promise<string> {
  return parseString(await qeval(expr, pkg));
}

const meta = new WeakMap<object, Freshness>();
/** When a value returned by these reads was read, and whether it is a fallback. */
export function freshnessOf(v: unknown): Freshness | undefined {
  return v && typeof v === "object" ? meta.get(v) : undefined;
}

const isNull = (t: string) => /^\("null" string\)/.test(t);

async function json<T>(expr: string, keep?: (t: string) => boolean): Promise<T> {
  const a = await abciQuery("vm/qeval", config.stiles + "." + expr, { keep });
  const v = JSON.parse(parseString(a.text)) as T;
  if (v && typeof v === "object") meta.set(v, { at: a.at, stale: a.stale });
  return v;
}

/** One page of registered realms in path order (the chain caps a page at 50). */
export const realms = (from = 0, limit = 50) => json<RealmPage>(`RealmsJSON(${Math.max(0, Math.trunc(from))}, ${Math.min(50, Math.max(1, Math.trunc(limit)))})`);
/** A realm's record; never runs the realm's own code. */
export const summary = (path: string) => json<Summary>("SummaryJSON(" + gnoString(path) + ")");
/** The harness's promises under the active rules, as last recorded. */
export const promises = (path: string) => json<Promises>("PromisesJSON(" + gnoString(path) + ")");
/** Records [from, from+limit), oldest first. */
export const records = (path: string, from: number, limit: number) =>
  json<RecordPage>(`RecordsJSON(${gnoString(path)}, ${Math.max(1, from | 0)}, ${Math.min(100, Math.max(1, limit | 0))})`);
/** A run never changes once it exists, so only a missing run is re-read. */
export const run = (id: string) => json<RunView | null>("RunJSON(" + gnoString(id) + ")", (t) => !isNull(t));
export const finding = (id: string) => json<FindingView | null>("FindingJSON(" + gnoString(id) + ")", (t) => !isNull(t));

/** The live audit: replays the realm's own ledger from the recorded checkpoint (runs the realm's getter). */
export const auditLive = (path: string) => qevalString("AuditLive(" + gnoString(path) + ", 0, 0)");

/**
 * Free preview. Every scenario is different, so it skips the shared cache and
 * the fallback (a stale verdict for a new scenario would be wrong); identical
 * requests within a few seconds share one read.
 */
const sims = new Map<string, { at: number; value: Promise<string> }>();
export function simulate(path: string, scenario: string): Promise<string> {
  const data = config.stiles + ".Simulate(" + gnoString(path) + ", " + gnoString(scenario) + ")";
  const hit = sims.get(data);
  if (hit && Date.now() - hit.at < LIVE_MS) return hit.value;
  const value = hedged("vm/qeval", data).then(parseString, (e) => { throw e instanceof ChainError ? e : unreachable(); });
  sims.set(data, { at: Date.now(), value });
  value.catch(() => sims.delete(data));
  if (sims.size > 200) for (const [k, v] of sims) if (Date.now() - v.at >= LIVE_MS) sims.delete(k);
  return value;
}

/** The message of a failed read, for pages. */
export function messageOf(e: unknown): string {
  return e instanceof ChainError ? e.message : "Something went wrong reading the chain.";
}
