// Shapes of the JSON reads in r/stiles/api.gno.
export type Status =
  | "UNREGISTERED" | "REGISTERED" | "UNTESTED" | "VERIFIED"
  | "OUTDATED" | "VIOLATION_CONFIRMED" | "SUPERSEDED";

export interface RealmListItem { path: string; status: Status; rules: number; suite: number; findings: number }

export interface Version { version: number; text: string; proposedAt: number; activateAt: number; state: string }
export interface SuiteItem { hash: string; class: string; text: string; run: string | null; verdict: string | null }
export interface FindingItem { id: string; invariant: string; severity: string; run: string; ruleVersion: number; scenario: string }
export interface RunItem { id: string; verdict: string; ruleVersion: number; suiteVersion: number; height: number }
export interface RecordItem {
  seq: number; height: number; kind: string; ref: string; hash: string; prevHash: string;
  ruleVersion: number; suiteVersion: number;
}
export interface Promise_ { id: string; severity: string; desc: string }

export interface Summary {
  path: string;
  status: Status;
  scope: string;
  flags?: string[];
  height?: number;
  engine?: string;
  harness?: string;
  admin?: string;
  registeredAt?: number;
  minDelay?: number;
  prev?: string;
  next?: string;
  activeVersion?: number;
  rules?: string;
  versions?: Version[];
  pending?: { version: number; activateAt: number; diff: string[] } | null;
  suiteVersion?: number;
  suite?: SuiteItem[];
  lastPass?: { ruleVersion: number; suiteVersion: number; height: number } | null;
  promises?: Promise_[];
  findings?: FindingItem[];
  runs?: RunItem[];
  recordCount?: number;
  records?: RecordItem[];
  audit?: string;
}

export interface RunView {
  id: string; realm: string; engine: string; harness: string; scenario: string; scenarioHash: string;
  ruleVersion: number; activeVersion: number; suiteVersion: number; verdict: string; firstFailStep: number;
  invariant: string; severity: string; failed: string; runner: string; height: number;
  evidenceHash: string; trace: string;
}
