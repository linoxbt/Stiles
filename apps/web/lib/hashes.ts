// Recomputes Stiles hashes so readers needn't trust the page (r/stiles records.gno, engine.gno).

async function sha256hex(s: string): Promise<string> {
  const data = new TextEncoder().encode(s);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export interface HashedRecord {
  seq: number; height: number; kind: string; ref: string; hash: string; prevHash: string;
  ruleVersion: number; suiteVersion: number;
}

/** RecordHash = hex(sha256(prevHash|realm|kind|ref|ruleVersion|suiteVersion|height|seq)). */
export function recordHash(realm: string, r: HashedRecord): Promise<string> {
  return sha256hex([r.prevHash, realm, r.kind, r.ref, r.ruleVersion, r.suiteVersion, r.height, r.seq].join("|"));
}

/**
 * Verifies hashes, links and numbering of consecutive records given newest
 * first. Record 1, if present, must start the chain (empty prevHash).
 */
export async function verifyChain(realm: string, newestFirst: HashedRecord[]): Promise<{ ok: boolean; checked: number; error?: string }> {
  for (let i = 0; i < newestFirst.length; i++) {
    const r = newestFirst[i];
    if ((await recordHash(realm, r)) !== r.hash) return { ok: false, checked: i, error: "record " + r.seq + " hash mismatch" };
    const older = newestFirst[i + 1];
    if (older && older.seq !== r.seq - 1) return { ok: false, checked: i, error: "records " + older.seq + " and " + r.seq + " are not consecutive" };
    if (older && older.hash !== r.prevHash) return { ok: false, checked: i, error: "record " + r.seq + " does not link to " + older.seq };
    if (r.seq === 1 && r.prevHash !== "") return { ok: false, checked: i, error: "record 1 claims a predecessor" };
  }
  return { ok: true, checked: newestFirst.length };
}

/** EvidenceHash = hex(sha256(trace + "\nsuite v" + suiteVersion)). */
export function evidenceHash(trace: string, suiteVersion: number): Promise<string> {
  return sha256hex(trace + "\nsuite v" + suiteVersion);
}
