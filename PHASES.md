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

**Done Nov 28.** Code in `gno/` (namespace placeholder `stilesdev`, swapped for the real
address namespace at deploy). `scripts/test.sh` runs fmt, lint, the no-banker check and every test.

- [x] `p/<ns>/stiles/rules`: RuleSet, ActionRecord, ActorScore, Parse/Encode, Score, Replay, Totals, Diff (T-R-1–6)
- [x] `p/<ns>/stiles/spec`: scenario DSL with canonical encoding, keyless actor aliases, Harness/Factory/Invariant, Severity (T-S-1–2)
- [x] `r/<ns>/stiles`: Register (self-registration, guards), two-step successor link (`ConfirmSuccessor` by the old admin) with suite inheritance
- [x] Rule versions: ActiveRules, ActiveVersion, PendingRules, ProposeRules with MinDelay, CancelRules (T-ST-3, T-ST-4)
- [x] Suite: AddToSuite, SuiteVersion, canonical scenario hashes
- [x] Hash-linked records (RecordsText dump, RecordHash) and computed status with four flags (T-ST-13; T-ST-11 for every transition Phase 1 can drive)
- [x] Registration tests T-ST-1, T-ST-2, T-ST-12; cross-realm registration filetest with events

Carried into Phase 2: the Run-driven status transitions of T-ST-11 (RunSuite pass, challenge Run violation).

## Phase 2 — Test harness engine + demo engines (Dec 3–6)

**Done Dec 7** (a day late). The v1 suite fails exactly twice (S5, S6) with three findings;
v2 passes 6/6 and turns VERIFIED; a rule change makes it OUTDATED until re-run.

- [x] Tavern Points engine v1 (both bugs) and v2 (fixed), with harnesses and INV-1–4
- [x] `execute` loop, safeApply/safeCheck, RULES-REPRODUCE, max-severity runs, args copied, errors truncated
- [x] Run, RunSuite (cached runs reused), Simulate; run and finding dedupe keyed by realm
- [x] One Finding per distinct failed invariant
- [x] Tests T-ST-5–8, T-ST-10, T-ST-14, T-ST-15, broken-harness guards, Run-driven T-ST-11
- [x] Milestone: S5 and S6 confirm on v1 in `gno test` (also as a filetest of the full v1 demo)
- [x] Storage redesign: one avl tree plus compact string lines per realm; the v1 demo costs
      23 KB of storage (was 150 KB) and 73M gas

Moved to Phase 5: T-ST-9 (target realm state unchanged by a RunSuite) needs the production realms.

## Phase 3 — Evidence system (Dec 6–7)

**Done Dec 7.** `z3_render_filetest.gno` plays the whole demo and holds every page as golden output.

- [x] EvidenceHash per run (sha256 of the trace text and suite version); record hash chain checkable off-chain (T-ST-13)
- [x] Render pages: home, `realm/<path>`, `run/<id>`, `finding/<id>`, `verify/<path>`, with txlinks for Run and RunSuite and a free `qeval` reproduce command on every run
- [x] `ScopeSentence(path)`: the scope line every status ships with
- [x] `chain.Emit` events (FR-20): Registered, RulesProposed, RulesCancelled, SuiteChanged, RunRecorded, FindingConfirmed, SuiteRun, SuccessorLinked

## Phase 5 — Demo realms (Dec 7–8)

**Done Dec 7.**

- [x] `r/<ns>/tavernpoints/v1` and `/v2`: thin wrappers with RegisterWithStiles, Checkin/Quest/Claim, the Ledger getter and Render; admin = the deployer
- [x] Suite S1–S6 on the real realms: v1 fails exactly S5 and S6, v2 passes 6/6 (T-ST-7, T-ST-18)
- [x] T-ST-9: a full RunSuite leaves the production realm's state byte-identical
- [x] The replay bug reproduces in production (the same quest nonce scores twice on v1)
- [x] Live rule change on v2: VERIFIED with RULE_CHANGE_PENDING, OUTDATED at activation, VERIFIED after a re-run; earlier actions keep their v1 points

Next: Phase 6 before Phase 4. The vault and live audit are on the critical path (never cut);
the web app is not (gnoweb can carry the demo).

## Phase 4 — Frontend (Dec 8–11)

**Done Dec 7** (built and checked locally against gnodev; not deployed).

- [x] `apps/web` (Next.js, TypeScript): `/`, `/r/<path>`, `/runs/<id>`, `/verify`; one free query per page via new `RealmsJSON` / `SummaryJSON` / `RunJSON` reads
- [x] StatusLine with scope sentence and flags, trace table with pinned first failure, rule diff with block countdown, promises, suite results, findings, runs, live audit, timeline
- [x] Simulate → Confirm flow; Adena signing with wallet states, and the gnokey command shown for every action
- [x] Hash chain and evidence hashes recomputed in the browser (they match the realm's)
- [x] Checked in a headless browser against a seeded local chain: every page renders, Simulate shows the S5 violation, no console errors
- [x] T-W-1 (`apps/web/tests/wallet.e2e.mjs`): wallet states, rejection and a signed Run in a browser, with a stand-in for Adena whose transaction gnokey broadcasts
- [ ] Re-check the Adena `DoContract` call shape against the live extension (needs a browser with Adena)
- [x] Deploy the web app to Vercel (project `stiles`, linked to `main`); set `NEXT_PUBLIC_STILES` after the Onyx deploy

## Phase 6 — Integration (Dec 11–12)

**Done Dec 7**, ahead of Phase 4 (critical path first).

- [x] `r/<ns>/tavernvault`: Enroll gated on `stiles.IsVerified`, with Render (T-V-1: refuses v1 VIOLATION_CONFIRMED and v2 UNTESTED, then accepts v2)
- [x] `stiles.AuditLive(path, from, limit)`: replays the production ledger from record 0 through the registered getter; shown on every realm page (T-L-1: one mismatch on v1 after a live replay, none on v2)
- [ ] Template repo for new realms (P1, cut unless time allows)

## Phase 7 — Security and testing (Dec 12–13)

**Done Dec 7.** Results in [SECURITY.md](SECURITY.md).

- [x] T-ST-16 (gas): the cap-limited worst case (10 scenarios × 32 steps in one RunSuite) costs 742M gas and 54 KB storage (870M after the Dec 10 audit fixes), under the 2B gas the app sends for RunSuite
- [x] T-ST-17 (state fuzz): 300 random scenarios × 2 engines; Simulate never writes, Run appends exactly its records, the chain verifies, v2 never breaks a promise
- [x] Review against the Gno security guide checklist, including hypothesis (C): harness code runs under Stiles' authority but can't reach its state or forge its events
- [x] Fresh-eyes review notes and known limits recorded

## Phase 8 — Deployment (Dec 13–14)

**Local part done Dec 7; Onyx Dec 11.** Measured costs and hashes: [DEPLOYMENTS.md](DEPLOYMENTS.md).

- [x] `scripts/deploy.sh`: namespace rewrite into `build/`, addpkg in dependency order (dry run unless `GO=1`)
- [x] `scripts/seed.sh`: idempotent v1 registration and S1–S6 (dry run unless `GO=1`)
- [x] T-E2E-1 locally (`scripts/e2e.sh`): every package deployed with addpkg on an in-memory node, then the Section 20 demo transactions in order, each verdict checked on chain
- [x] T-E2E-2 locally: the rule change activates after 25 blocks with no Stiles transaction (OUTDATED), then RunSuite restores VERIFIED
- [x] Onyx: deploy, seed, demo transactions and DEPLOYMENTS.md hashes (Dec 11, namespace g163mv…h2yv)
- [x] Point the Vercel app at the Onyx realms
- [x] Dec 12: fixes from the second audit (lineage, evidence-bound records, confirmed predecessors, saved live audits, incremental scoring) published under a second namespace
- [ ] Dec 12 deployment enabled by an Onyx approver (the chain now parks new packages), then seeded, replayed with two keys and pointed to by Vercel
- [ ] First video take

## Phase 9 — Submission (Dec 15–17)

**Docs done Dec 7.** The rest needs you.

- [x] README: what Stiles proves and doesn't, why Gno, the demo, reproduce-a-run command, layout, tests
- [x] [docs/INTEGRATION.md](docs/INTEGRATION.md): consumer snippet, the integration contract, harness rules, rules text, scenario language, successors
- [x] [docs/DEMO.md](docs/DEMO.md): the 3:00 runbook with all ten transactions and their gnokey fallbacks
- [ ] Record the video (under 3:10, every verdict with its tx hash)
- [ ] DoraHacks submission by the evening of Dec 17 (Lagos)

## P1, only if Phase 8 is done early

Runner fuzzer, Tier B bundles, binding check, Note. (CancelRules and RecordLiveAudit were built.)
