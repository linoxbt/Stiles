import type { Status } from "@/lib/types";

const meaning: Record<Status, string> = {
  UNREGISTERED: "The realm never called Register.",
  REGISTERED: "Rules and a harness are published; nothing has been tested yet.",
  UNTESTED: "A suite exists, but it hasn't fully passed under the current rules and suite.",
  VERIFIED: "Every suite scenario passed under the active rules, and no High or Critical finding exists.",
  OUTDATED: "It passed before, but the rules or the suite changed since.",
  VIOLATION_CONFIRMED: "At least one High or Critical promise was broken by a scenario the chain itself executed.",
  SUPERSEDED: "A successor replaced this version; its findings stay on the record.",
};

/** The status word in its colour, then the scope sentence. Never an icon alone. */
export default function StatusLine({ status, scope, flags }: { status: Status; scope: string; flags?: string[] }) {
  return (
    <div className={"statusline s-" + status}>
      <div className="status">{status}</div>
      <p className="scope">{scope}</p>
      <p className="note">
        {meaning[status]} Stiles never says a realm is safe: it says what was tested, under which rules, and what happened.
      </p>
      {flags && flags.length > 0 && <div>{flags.map((f) => <span key={f} className="flag">{f}</span>)}</div>}
    </div>
  );
}
