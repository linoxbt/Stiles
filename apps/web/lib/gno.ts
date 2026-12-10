// Read-only chain access: vm/qeval over Tendermint JSON-RPC, server side.
import { config } from "./config";
import { gnoString, parseString } from "./qeval";
import { readableError } from "./errors";
import type { FindingView, Promises, RealmPage, RecordPage, RunView, Summary } from "./types";

export class ChainError extends Error {}

const TIMEOUT_MS = 8_000;
const CACHE_MS = 5_000;
const cache = new Map<string, { at: number; value: Promise<string> }>();

async function post(path: string, data: string): Promise<string> {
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
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new ChainError(`The RPC answered HTTP ${res.status}.`);
  const body = await res.json().catch(() => null);
  const base = body?.result?.response?.ResponseBase;
  if (!base) throw new ChainError("The RPC sent a response this app can't read.");
  if (base.Error) {
    const raw: string = base.Log || JSON.stringify(base.Error);
    console.error("[stiles] query failed:", data.slice(0, 200), "->", raw.split("\n")[0]);
    throw new ChainError(readableError(raw));
  }
  return Buffer.from(base.Data ?? "", "base64").toString("utf8");
}

/** One abci_query with an 8 s timeout, one retry on network failure, and a 5 s cache. */
async function abciQuery(path: string, data: string): Promise<string> {
  const key = path + "\n" + data;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  const value = (async () => {
    for (let attempt = 0; ; attempt++) {
      try {
        return await post(path, data);
      } catch (e) {
        if (e instanceof ChainError) throw e; // the chain answered: don't retry
        if (attempt === 0) continue;
        console.error("[stiles] RPC unreachable:", config.rpc, (e as Error).message);
        throw new ChainError("The chain's RPC at " + config.rpc + " did not answer. Try again in a moment.");
      }
    }
  })();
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
