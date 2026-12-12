// Turns a VM or RPC error into one sentence a person can act on. Shared by
// server reads and browser signing.

const CODES: Record<string, string> = {
  ERR_NOT_REALM: "Only the realm's own code can do this.",
  ERR_NOT_ADMIN: "Only the realm's admin can do this, signing directly.",
  ERR_DUPLICATE: "This realm is already registered.",
  ERR_UNKNOWN_REALM: "This realm is not registered with Stiles.",
  ERR_BAD_PATH: "That is not a valid package path.",
  ERR_BAD_ADMIN: "That admin address is not valid.",
  ERR_DELAY: "The rule-change delay is out of range.",
  ERR_RULES_PARSE: "The rules text doesn't parse.",
  ERR_PENDING_EXISTS: "A rule change is already pending.",
  ERR_NO_PENDING: "There is no pending rule change.",
  ERR_NO_CHANGE: "The proposed rules are the same as the active ones.",
  ERR_SCENARIO_PARSE: "The scenario doesn't parse.",
  ERR_SUITE_FULL: "The suite is full (10 scenarios).",
  ERR_IN_SUITE: "That scenario is already in the suite.",
  ERR_BAD_CLASS: "The scenario class is not valid.",
  ERR_DUP_RUN: "This scenario already ran under the active rules; open the existing run.",
  ERR_EMPTY_SUITE: "The suite is empty.",
  ERR_HARNESS: "The realm's harness is broken.",
  ERR_UNKNOWN_RUN: "No such run.",
  ERR_UNKNOWN_FINDING: "No such finding.",
  ERR_SUCCESSOR_ADMIN: "A successor must name the same admin.",
  ERR_ALREADY_SUPERSEDED: "This realm already has a successor.",
  ERR_NOT_SUCCESSOR: "That realm did not name this one as its predecessor.",
  ERR_SUCCESSOR_SUPERSEDED: "The successor already has a successor.",
};

export function readableError(raw: string): string {
  const text = String(raw ?? "");
  // Prefer the plain "panic: ERR_..." line; the Data line repeats it Go-quoted.
  const m = text.match(/panic:\s*(ERR_[A-Z_]+)(?::\s*([^\n]*))?/) ?? text.match(/\b(ERR_[A-Z_]+)(?::\s*([^\n]*))?/);
  if (m) {
    const base = CODES[m[1]] ?? m[1];
    let detail = (m[2] ?? "").replace(/", args:.*$/, "").replace(/\\"/g, '"').trim().replace(/^scenario:\s*/, "");
    if (detail.length > 300) detail = detail.slice(0, 300) + "…";
    const explains = ["ERR_SCENARIO_PARSE", "ERR_HARNESS", "ERR_SUITE_FULL", "ERR_RULES_PARSE"].includes(m[1]) || !CODES[m[1]];
    return detail && explains ? base.replace(/\.$/, "") + ": " + detail : base;
  }
  if (/out of gas/i.test(text)) return "The transaction ran out of gas.";
  if (/insufficient fee|insufficient funds/i.test(text)) return "The account can't pay the fee.";
  if (/TRANSACTION_REJECTED|transaction rejected|user rejected|rejected by (the )?user|denied by (the )?user|cancel+ed by (the )?user/i.test(text)) {
    return "The signature was rejected in the wallet.";
  }
  const panic = text.match(/panic:\s*([^\n]+)/i) ?? text.match(/VM panic[^:]*:\s*([^\n]+)/i);
  // A Tendermint error block starts "--= Error =--"; its message is in the traces.
  const trace = text.match(/Msg Traces:\s*\n\s*\d+\s+\S+ - ([^\n]+)/);
  const line = (panic ? panic[1] : trace ? trace[1] : text.split("\n")[0].replace(/^--= Error =--$/, "")).trim();
  return line.length > 200 ? line.slice(0, 200) + "…" : line || "The chain returned an error.";
}
