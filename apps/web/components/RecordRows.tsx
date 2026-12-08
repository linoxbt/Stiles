import Link from "next/link";
import type { RecordItem } from "@/lib/types";
import { describeRecord } from "@/lib/status";

/** The hash-linked history, read like a changelog: tag and block on the left. */
export default function RecordRows({ records, realms }: { records: RecordItem[]; realms?: string[] }) {
  return (
    <div className="card rows">
      {records.map((r, i) => {
        const d = describeRecord(r);
        const body = (
          <>
            <div className="when">
              <span className={"tag " + d.tone}>{d.tag}</span>
              <span className="date">block {r.height}</span>
            </div>
            <div>
              <div><span className="ref">#{r.seq}</span><span className="h3" style={{ fontSize: 17 }}>{d.title}</span></div>
              <div className="desc">{realms ? <><code>{realms[i]}</code>{d.detail ? " · " : ""}</> : null}{d.detail}</div>
            </div>
            <code className="small muted" title={r.hash}>{r.hash.slice(0, 6)}…{r.hash.slice(-4)}</code>
          </>
        );
        return d.href
          ? <Link key={r.seq + r.hash} href={d.href} className="entry">{body}</Link>
          : <div key={r.seq + r.hash} className="entry">{body}</div>;
      })}
    </div>
  );
}
