# Stiles build phases

Solo build, Nov 28 – Dec 17, 2026. Submission deadline: Dec 18, 01:00 UTC (02:00 Lagos);
submit on the evening of Dec 17. Source of truth: the Stiles build specification (Section 15
for the schedule, Section 14 for test IDs, Section 18 for the cut list).

Phases run one after another; boundaries share half-days. Efforts total 19.5 days across
20 calendar days, so the only slack is the Phase 9 buffer. Plan as if P1 work is cut.

| # | Phase | Dates | Effort | Gate to leave the phase |
|---|-------|-------|--------|-------------------------|
| 0 | Feasibility | Nov 28–29 | 1.5 d | A1–A7 each proven, or its fallback chosen and written into the spec |
| 1 | Core protocol | Nov 30 – Dec 3 | 3.5 d | T-R-1–6, T-S-1–2, T-ST-1–4, T-ST-11–13 green |
| 2 | Test harness engine + demo engines | Dec 3–6 | 3 d | Both exploits (S5, S6) confirm in `gno test`; T-ST-5–10, 14, 15 green |
| 3 | Evidence system | Dec 6–7 | 1.5 d | T-ST-13 green; Render pages readable on gnodev |
| 5 | Demo realms | Dec 7–8 | 0.5 d | T-ST-7, T-ST-18 green |
| 4 | Frontend | Dec 8–11 | 3.5 d | T-F-1, T-W-1 green; deployed preview |
| 6 | Integration | Dec 11–12 | 1 d | T-V-1, T-L-1 green |
| 7 | Security and testing | Dec 12–13 | 1.5 d | All P0 tests green; security-guide checklist ticked |
| 8 | Deployment (Onyx) | Dec 13–14 | 1.5 d | T-E2E-1, T-E2E-2 pass on Onyx; first video take recorded Dec 14 |
| 9 | Submission | Dec 15–17 | 2 d | Video under 3:10; every link works without a wallet; DoraHacks form sent |

Phase 5 runs before Phase 4 so the frontend is built against real demo realms.

## Phase 0 — Feasibility (Nov 28–29)

Prove the assumptions the design rests on before building anything else. Work lives in `spikes/`.

**Done Nov 28: all seven hold, no fallback needed.** Results, gas measurements and findings: [spikes/README.md](spikes/README.md).

- [x] Build `gno` and `gnokey` from source; pin the gno commit in `spikes/README.md`
- [x] A1: a `/p/` top-level factory passed by a realm, stored in Stiles, called later with no boundary; a panic inside is caught by `recover`
- [x] A2: `qeval` of a read that builds a fresh harness and runs it succeeds with no write error
- [x] A3: `stiles.Register(cross(cur), …)` with function-value arguments compiles and runs from a realm's crossing function
- [x] A4: gas for a 32-step scenario with 5 invariants: 57.7M, under the 3B block limit; caps kept, gas defaults raised
- [x] A5: a realm-declared getter stored in Stiles can be called later and runs under the target realm's authority
- [x] A6: a factory from a `private = true` package can't be stored in Stiles
- [x] A7: a transaction that panics can still be broadcast and gets a hash
- [x] Results table and gas note in `spikes/README.md`; results and new gas defaults written into the spec

Fallbacks (spec 2.2, 22.1): A1 → statically import the demo harnesses; A2 → simulate only in the
runner on gnodev; A3 → register from `init()`; A4 → cap at 6 scenarios × 16 steps;
A5 → drop AuditLive; A6 → binding check flags private packages; A7 → show the simulated refusal.

## Phase 1 — Core protocol (Nov 30 – Dec 3)

- [ ] `p/<ns>/stiles/rules`: RuleSet, ActionRecord, Parse/Encode, Score, Replay, Totals, Diff (T-R-1–6)
- [ ] `p/<ns>/stiles/spec`: scenario DSL with canonical encoding, actor aliases, Harness/Factory/Invariant, Severity (T-S-1–2)
- [ ] `r/<ns>/stiles`: Register (self-registration, guards, successor link signed by the old admin, suite inheritance)
- [ ] Rule versions: ActiveRules, ActiveVersion, ProposeRules with MinDelay (T-ST-3, T-ST-4)
- [ ] Suite: AddToSuite, SuiteVersion
- [ ] Hash-linked records and computed status with flags (T-ST-11, T-ST-13)
- [ ] Registration tests T-ST-1, T-ST-2, T-ST-12

## Phase 2 — Test harness engine + demo engines (Dec 3–6)

- [ ] Tavern Points engine v1 (both bugs) and v2 (fixed), with harnesses and INV-1–4
- [ ] `execute` loop, safeApply/safeCheck, RULES-REPRODUCE, max-severity runs
- [ ] Run, RunSuite, Simulate; run and finding dedupe keyed by realm
- [ ] One Finding per distinct failed invariant
- [ ] Tests T-ST-5–10, T-ST-14, T-ST-15
- [ ] Milestone: S5 and S6 confirm on v1 in `gno test` by Dec 6

## Phase 3 — Evidence system (Dec 6–7)

- [ ] EvidenceHash per run; record hash chain checkable off-chain (T-ST-13)
- [ ] Render pages: home, `realm/<path>`, `run/<id>`, `finding/<id>`, `verify/<path>`
- [ ] `chain.Emit` events (FR-20)

## Phase 5 — Demo realms (Dec 7–8)

- [ ] `r/<ns>/tavernpoints/v1` and `/v2` thin wrappers with RegisterWithStiles and Ledger
- [ ] Suite S1–S6; T-ST-7, T-ST-18

## Phase 4 — Frontend (Dec 8–11)

- [ ] Day 1: confirm the Adena call shape and gno-js-client API
- [ ] Next.js P0 routes (spec 12.2), StatusLine, trace table, RuleDiff, ReproduceBox, TxReceipt
- [ ] Simulate → Confirm flow with Adena; gnoweb fallback links on every page
- [ ] T-F-1, T-W-1

## Phase 6 — Integration (Dec 11–12)

- [ ] `r/<ns>/tavernvault` gating on IsVerified (T-V-1)
- [ ] AuditLive read path (T-L-1)
- [ ] Template repo for new realms (P1 if time allows)

## Phase 7 — Security and testing (Dec 12–13)

- [ ] T-ST-16 (gas), T-ST-17 (Stiles state fuzz)
- [ ] Threat model review against the Gno security guide checklist
- [ ] Fresh-eyes review; test report

## Phase 8 — Deployment (Dec 13–14)

- [ ] Deploy all packages to Onyx in spec order; DEPLOYMENTS.md with paths and tx hashes
- [ ] Idempotent seed script (v1 registered, suite S1–S6; no rule proposal seeded)
- [ ] Measure Onyx block time; set v2's minDelay before deploying v2
- [ ] Web app to Vercel; T-E2E-1, T-E2E-2 on Onyx
- [ ] First video take on Dec 14

## Phase 9 — Submission (Dec 15–17)

- [ ] README: what Stiles proves and doesn't, integration contract, reproduce-a-run command, threat model
- [ ] Final demo video (under 3:10), every verdict with its tx hash
- [ ] DoraHacks submission by the evening of Dec 17 (Lagos)

## P1, only if Phase 8 is done early

Runner fuzzer, Tier B bundles, binding check, Note, CancelRules, RecordLiveAudit.
