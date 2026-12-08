import Link from "next/link";
import type { RunItem } from "@/lib/types";

/** One square per recent run, oldest to newest, like an uptime bar. */
export default function RunBars({ runs, slots = 20 }: { runs: RunItem[]; slots?: number }) {
  const recent = [...runs].reverse().slice(-slots);
  const empty = Math.max(0, slots - recent.length);
  return (
    <div className="bars" aria-label="recent runs">
      {Array.from({ length: empty }, (_, i) => <span key={"e" + i} className="bar" title="no run" />)}
      {recent.map((r) => (
        <Link key={r.id} href={"/runs/" + r.id} className={"bar " + (r.verdict === "PASS" ? "ok" : "bad")}
          title={`${r.id}: ${r.verdict} (rules v${r.ruleVersion}, block ${r.height})`} />
      ))}
    </div>
  );
}
