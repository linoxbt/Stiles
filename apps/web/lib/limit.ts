// Rate limits for the API routes, per server instance.
//
// A client is keyed by Netlify's x-nf-client-connection-ip, which Netlify sets
// and clients cannot. Elsewhere (local runs, other hosts) there is no header a
// client can't forge, so everyone shares one key rather than trusting
// x-forwarded-for. A global cap per route bounds the load on the public RPC
// however many addresses a client uses.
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

/** True when this request to `route` is within both the per-client and the global limit. */
export function allow(req: Request, route: string, perMinute: number): boolean {
  const client = req.headers.get("x-nf-client-connection-ip")?.trim() || "shared";
  const now = Date.now();
  return take(route + "|" + client, perMinute, now) && take(route + "|*", perMinute * 20, now);
}
