import { NextResponse, type NextRequest } from "next/server";
import { FINDING_RE, PATH_RE, REALM_PAGES, RUN_RE } from "@/lib/ids";

// Pages stream behind a loading state, so by the time a page finds out an id
// is wrong the 200 status is already sent. Malformed ids are caught here
// instead, before rendering, and get a real 404. (Well-formed ids that do not
// exist still render the not-found page, marked noindex.)
export function middleware(req: NextRequest) {
  const parts = req.nextUrl.pathname.split("/").filter(Boolean);
  let ok = true;
  try {
    const seg = parts.map(decodeURIComponent);
    if (seg[0] === "runs") ok = seg.length === 2 && RUN_RE.test(seg[1]);
    else if (seg[0] === "findings") ok = seg.length === 2 && FINDING_RE.test(seg[1]);
    else if (seg[0] === "r") {
      const i = seg.indexOf("-");
      const path = (i < 0 ? seg.slice(1) : seg.slice(1, i)).join("/");
      ok = PATH_RE.test(path) && (i < 0 || (seg.length === i + 2 && (REALM_PAGES as readonly string[]).includes(seg[i + 1])));
    }
  } catch {
    ok = false; // bad percent-encoding
  }
  if (ok) return NextResponse.next();
  return NextResponse.rewrite(new URL("/_not-found", req.url), { status: 404 });
}

export const config = { matcher: ["/runs/:path*", "/findings/:path*", "/r/:path*"] };
