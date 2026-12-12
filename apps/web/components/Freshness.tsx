import type { Freshness as F } from "@/lib/gno";

function ago(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return s + " s";
  const m = Math.round(s / 60);
  return m < 60 ? m + " min" : Math.round(m / 60) + " h";
}

/**
 * When the data on a page was read. A status is never older than 5 s; if the
 * RPC is down, the page shows the last answer and says how old it is.
 */
export default function Freshness({ f, height, inline }: { f?: F; height?: number; inline?: boolean }) {
  const block = height ? "block " + height.toLocaleString("en-US") : "";
  if (f?.stale) {
    return (
      <p className={"stale small" + (inline ? " inline" : "")} role="status">
        <strong>Stale.</strong> The chain&apos;s RPC isn&apos;t answering, so this is the last answer it gave{block ? ", as of " + block : ""}, read {ago(Date.now() - f.at)} ago. The status may have changed since.
      </p>
    );
  }
  if (!block) return null;
  return <span className="mono small muted" title={f ? "read " + ago(Date.now() - f.at) + " ago" : undefined}>as of {block}</span>;
}
