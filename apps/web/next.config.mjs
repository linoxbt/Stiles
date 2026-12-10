const production = process.env.NODE_ENV === "production";

// A deployed build must say which Stiles realm it reads; the dev default
// (gno.land/r/stilesdev/stiles) is only for a local gnodev.
for (const name of ["NEXT_PUBLIC_STILES", "NEXT_PUBLIC_GNO_RPC", "NEXT_PUBLIC_CHAIN_ID"]) {
  if (production && !process.env[name] && !process.env.STILES_ALLOW_DEV_DEFAULTS) {
    throw new Error(`${name} is not set. Set it on the host (see apps/web/.env.example), or set STILES_ALLOW_DEV_DEFAULTS=1 for a local build.`);
  }
}

const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'", // Next's inline bootstrap and the theme script
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

/** @type {import('next').NextConfig} */
export default {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    const headers = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ];
    if (production) headers.push({ key: "Content-Security-Policy", value: csp });
    return [{ source: "/:path*", headers }];
  },
};
