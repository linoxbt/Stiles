// Shapes of the JSON reads in r/stiles/api.gno.
export type Status =
  | "UNREGISTERED" | "REGISTERED" | "UNTESTED" | "VERIFIED"
  | "OUTDATED" | "VIOLATION_CONFIRMED" | "SUPERSEDED";

export interface RealmPage { total: number; from: number; height?: number; realms: RealmListItem[] }

export interface RealmListItem {
  path: string; status: Status; scope: string; flags: string[]; rules: number; suite: number; suiteVersion: number;
  findings: number; high: number; latestFinding: FindingItem | null; recordCount: number; runCount: number;
  runs: RunItem[]; records: RecordItem[];
}

export interface Version { version: number; text: string; proposedAt: number; activateAt: number; state: string }
export interface SuiteItem { hash: string; class: string; text: string; run: string | null; verdict: string | null }
export interface FindingItem {
  id: string; invariant: string; severity: string; run: string; ruleVersion: number; scenario: string; confirmedAt: number;
}
export interface RunItem { id: string; verdict: string; ruleVersion: number; suiteVersion: number; height: number }
export interface RecordItem {
  seq: number; height: number; kind: string; ref: string; hash: string; prevHash: string;
  ruleVersion: number; suiteVersion: number;
}
export interface Promise_ { id: string; severity: string; desc: string }
export interface Promises { promises: Promise_[]; ruleVersion?: number; error: string }
export interface AuditRecord { records: number; mismatches: number; first: string[]; height: number }
export interface RecordPage { total: number; records: RecordItem[] }
export interface FindingView {
  finding: FindingItem; realm: string; engine: string; harness: string; scenarioText: string; confirmedAt: number; next: string;
}

export interface Summary {
  path: string;
  status: Status;
  scope: string;
  flags?: string[];
  height?: number;
  engine?: string;
  harness?: string;
  admin?: string;
  adminActed?: boolean;
  registeredAt?: number;
  minDelay?: number;
  prev?: string;        // confirmed by the predecessor's admin
  claimsPrev?: string;  // what the realm named, confirmed or not
  next?: string;
  activeVersion?: number;
  rules?: string;
  versions?: Version[];      // the newest 20
  versionCount?: number;
  pending?: { version: number; activateAt: number; diff: string[] } | null;
  suiteVersion?: number;
  suite?: SuiteItem[];
  lastPass?: { ruleVersion: number; suiteVersion: number; height: number } | null;
  findings?: FindingItem[];   // the newest 50
  findingCount?: number;      // all of them
  high?: number;              // High or Critical findings, all of them
  runCount?: number;
  runs?: RunItem[];
  recordCount?: number;
  records?: RecordItem[];
  audit?: AuditRecord | null;
  verifiedSince?: number;
}

export interface RunView {
  id: string; realm: string; engine: string; harness: string; scenario: string; scenarioHash: string;
  ruleVersion: number; activeVersion: number; suiteVersion: number; verdict: string; firstFailStep: number;
  invariant: string; severity: string; failed: string; runner: string; height: number;
  evidenceHash: string; trace: string;
}
