"use client";
import Link from "next/link";
import { config, gnowebUrl } from "@/lib/config";

/** Any page that throws ends here, with a way to retry. */
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="wrap page-head">
      <div className="eyebrow">Something went wrong</div>
      <h1 className="title" style={{ margin: "10px 0 12px" }}>This page could not be built.</h1>
      <p className="lead" style={{ marginTop: 0 }}>The chain may be slow or unreachable. The same records are always on gnoweb.</p>
      <div className="row" style={{ marginTop: 20 }}>
        <button className="btn" onClick={reset}>Try again</button>
        <Link href="/" className="btn ghost">Home</Link>
        <a href={gnowebUrl(config.stiles)} className="btn ghost" target="_blank" rel="noreferrer">Open Stiles on gnoweb ↗</a>
      </div>
    </main>
  );
}
