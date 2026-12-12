import type { Status } from "@/lib/types";
import { notProof, statusHeadline, statusMeaning, statusTone } from "@/lib/status";

/** The realm's status as a status-page banner, then its scope sentence. */
export default function StatusBanner({ status, scope, flags, side }: {
  status: Status; scope: string; flags?: string[]; side?: React.ReactNode;
}) {
  return (
    <div>
      <div className={"banner st-" + statusTone[status]}>
        <span className="dot" aria-hidden="true" />
        <span className="word"><span className="sr-only">Status: </span>{statusHeadline[status]}</span>
        <span className="banner-side row" style={{ gap: 14 }}>
          {side}
          <code className="small">IsVerified = {String(status === "VERIFIED")}</code>
        </span>
      </div>
      <p className="scope">{scope}</p>
      <p className="fineprint">{statusMeaning[status]} {notProof}</p>
      {flags && flags.length > 0 && (
        <div className="flags">{flags.map((f) => <span key={f} className={"tag " + (f === "VIOLATION_HISTORY" ? "bad" : f === "RULE_CHANGE_PENDING" ? "warn" : "")}>{f.replace(/_/g, " ")}</span>)}</div>
      )}
    </div>
  );
}
