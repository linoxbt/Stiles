import { NextResponse, type NextRequest } from "next/server";
import { FINDING_RE, PATH_RE, REALM_PAGES, RUN_RE } from "@/lib/ids";

// Two jobs, before any page renders:
//
// 1. A Content Security Policy with a fresh nonce per request: only scripts
//    that carry it (Next's own, and the theme script) may run, so an injected
//    inline script can't. Next reads the nonce from the request header.
// 2. Malformed run, finding and realm links get the in-app 404 page with a
//    real 404 status. Run and finding pages don't stream (no loading.tsx
//    above them), so a well-formed id that doesn't exist gets its 404 status
//    from the page itself.
function malformed(pathname: string): boolean {
  const parts = pathname.split("/").filter(Boolean);
  try {
    const seg = parts.map(decodeURIComponent);
    if (seg[0] === "missing") return true; // the rewrite target itself
    if (seg[0] === "runs") return !(seg.length === 2 && RUN_RE.test(seg[1]));
    if (seg[0] === "findings") return !(seg.length === 2 && FINDING_RE.test(seg[1]));
    if (seg[0] === "r") {
      const i = seg.indexOf("-");
      const path = (i < 0 ? seg.slice(1) : seg.slice(1, i)).join("/");
      return !(PATH_RE.test(path) && (i < 0 || (seg.length === i + 2 && (REALM_PAGES as readonly string[]).includes(seg[i + 1]))));
    }
    return false;
  } catch {
    return true; // bad percent-encoding
  }
}

export function csp(nonce: string, dev: boolean): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'", // React style attributes
    "img-src 'self' data:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}

export function middleware(req: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const policy = csp(nonce, process.env.NODE_ENV !== "production");
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", policy);
  const res = malformed(req.nextUrl.pathname)
    ? NextResponse.rewrite(new URL("/missing", req.url), { status: 404, request: { headers } })
    : NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", policy);
  return res;
}

// Every page; not static files or API routes (which return JSON, not HTML).
export const config = {
  matcher: [{ source: "/((?!api|_next/static|_next/image|favicon|icon|brand|fonts|.*\\.(?:svg|png|ico|woff2?)$).*)" }],
};
