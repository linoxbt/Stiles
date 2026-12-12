// Rate limits for the API routes, per server instance.
//
// On Vercel a client is keyed by x-real-ip, which Vercel's edge sets to the
// connecting address and overwrites if a client sends it (as it does
// x-forwarded-for). Anywhere else there is no header a client can't forge, so
// everyone shares one key rather than trusting a spoofable header. A global
// cap per route bounds the load on the public RPC however many addresses a
// client uses.
const hits = new Map<string, { start: number; n: number }>();

function take(key: string, perMinute: number, now: number): boolean {
  const h = hits.get(key);
  if (!h || now - h.start > 60_000) {
    hits.set(key, { start: now, n: 1 });
    if (hits.size > 10_000) for (const [k, v] of hits) if (now - v.start > 60_000) hits.delete(k);
    return true;
  }
  return ++h.n <= perMinute;
}

/** The client's address as the hosting edge reports it, or "shared". */
export function clientKey(req: Request, onVercel = !!process.env.VERCEL): string {
  if (!onVercel) return "shared";
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-vercel-forwarded-for")?.split(",")[0];
  return ip?.trim() || "shared";
}

/** True when this request to `route` is within both the per-client and the global limit. */
export function allow(req: Request, route: string, perMinute: number): boolean {
  const now = Date.now();
  return take(route + "|" + clientKey(req), perMinute, now) && take(route + "|*", perMinute * 20, now);
}
