// A small per-client rate limit for the API routes (per server instance).
const hits = new Map<string, { start: number; n: number }>();

/** True when the client may make another request to this route in this window.
 *  The client is keyed by Netlify's connection IP, which clients cannot set;
 *  x-forwarded-for is only a fallback for other hosts and local runs. */
export function allow(req: Request, route: string, perMinute: number): boolean {
  const ip = route + "|" + (req.headers.get("x-nf-client-connection-ip") ?? req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.start > 60_000) {
    hits.set(ip, { start: now, n: 1 });
    if (hits.size > 10_000) for (const [k, v] of hits) if (now - v.start > 60_000) hits.delete(k);
    return true;
  }
  return ++h.n <= perMinute;
}
