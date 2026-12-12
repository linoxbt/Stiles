// How statuses and record kinds read on screen. Pure functions, shared by pages.
import type { RecordItem, Status } from "./types";

export type Tone = "ok" | "bad" | "warn" | "neutral" | "super";

export const statusTone: Record<Status, Tone> = {
  VERIFIED: "ok",
  VIOLATION_CONFIRMED: "bad",
  OUTDATED: "warn",
  REGISTERED: "neutral",
  UNTESTED: "neutral",
  UNREGISTERED: "neutral",
  SUPERSEDED: "super",
};

export const statusHeadline: Record<Status, string> = {
  VERIFIED: "Verified",
  VIOLATION_CONFIRMED: "Violation confirmed",
  OUTDATED: "Outdated",
  REGISTERED: "Registered, not tested",
  UNTESTED: "Untested",
  UNREGISTERED: "Not registered",
  SUPERSEDED: "Superseded",
};

export const statusMeaning: Record<Status, string> = {
  UNREGISTERED: "The realm never called Register.",
  REGISTERED: "Rules and a harness are published; nothing has been tested yet.",
  UNTESTED: "A suite exists, but it hasn't fully passed under the current rules and suite.",
  VERIFIED: "Every suite scenario passed under the active rules, and no High or Critical finding exists.",
  OUTDATED: "It passed before, but the rules or the suite changed since.",
  VIOLATION_CONFIRMED: "At least one High or Critical promise was broken by a scenario the chain itself executed.",
  SUPERSEDED: "A successor replaced this version; its findings stay on the record.",
};

export const notProof = "Stiles never says a realm is safe: it says what was tested, under which rules, and what happened.";

export function verdictTone(v: string | null | undefined): Tone {
  return v === "PASS" ? "ok" : v === "VIOLATION" ? "bad" : "neutral";
}

const short = (h: string) => h.replace(/\b[0-9a-f]{64}\b/g, (x) => x.slice(0, 6) + "…" + x.slice(-4));

/** A record as a changelog entry: tag, tone, headline, detail, link. */
export function describeRecord(r: RecordItem): { tag: string; tone: Tone; title: string; detail: string; href?: string } {
  const ref = r.ref;
  const word = ref.split(" ")[0];
  switch (r.kind) {
    case "REGISTERED":
      return { tag: "Registered", tone: "neutral", title: "Registered with Stiles", detail: "Engine " + ref + ", rules v" + r.ruleVersion };
    case "RULES_PROPOSED":
      return { tag: "Rules", tone: "warn", title: "Rules " + ref.split(":")[0] + " proposed", detail: ref.split(": ").slice(1).join(": ") || "" };
    case "RULES_CANCELLED":
      return { tag: "Rules", tone: "warn", title: "Rules " + ref + " cancelled", detail: "The pending version will never activate." };
    case "SUITE_ADD":
      return { tag: "Suite", tone: "neutral", title: "Scenario added, suite v" + r.suiteVersion, detail: "Scenario " + short(ref) };
    case "RUN": {
      // "run-N VERDICT evidenceHash"
      const [, verdict = "", evidence] = ref.split(" ");
      return { tag: verdict === "VIOLATION" ? "Violation" : "Run", tone: verdictTone(verdict), title: word + " " + verdict.toLowerCase(),
        detail: "Executed on-chain under rules v" + r.ruleVersion + ", suite v" + r.suiteVersion + (evidence ? " · evidence " + short(evidence) : ""),
        href: "/runs/" + word };
    }
    case "FINDING": {
      // "fnd-N INVARIANT Severity run-N evidenceHash"
      const [id, inv, sev, run] = ref.split(" ");
      return { tag: "Finding", tone: "bad", title: inv + " broken (" + sev + ")",
        detail: id + ", confirmed " + (run ? "by " + run + " " : "") + "under rules v" + r.ruleVersion, href: "/findings/" + id };
    }
    case "SUITE_PASS": {
      // "PASS n/n runs id,id,... evidence digest"
      const m = /^(PASS \S+)(?: runs (\S+) evidence (\S+))?/.exec(ref);
      return { tag: "Suite pass", tone: "ok", title: "Suite " + (m ? m[1] : ref),
        detail: "Rules v" + r.ruleVersion + ", suite v" + r.suiteVersion + (m?.[3] ? " · evidence " + short(m[3]) : "") };
    }
    case "RULES_ACTIVATED": {
      // "vN active since block H"
      const [v, , , , at] = ref.split(" ");
      return { tag: "Rules", tone: "ok", title: "Rules " + v + " active", detail: at ? "Since block " + at + ", by height alone" : short(ref) };
    }
    case "LIVE_AUDIT": {
      // "records a-b: k mismatch(es)"
      const bad = !/: 0 mismatches$/.test(ref);
      return { tag: "Audit", tone: bad ? "bad" : "ok", title: "Live audit recorded", detail: ref };
    }
    case "SUITE_FAIL":
      return { tag: "Suite fail", tone: "bad", title: "Suite " + ref, detail: "Rules v" + r.ruleVersion + ", suite v" + r.suiteVersion };
    case "SUCCESSOR":
      return { tag: "Successor", tone: "super", title: "Successor linked", detail: short(ref) };
    default:
      return { tag: r.kind.replace(/_/g, " "), tone: "neutral", title: r.kind, detail: short(ref) };
  }
}
