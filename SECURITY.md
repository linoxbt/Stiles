# Security review (Phase 7, revised after the Dec 10 and Dec 12 audits)

Reviewed Dec 7, 2026, and revised Dec 10 and Dec 12, 2026 after two independent audits, against the Gno security guide
(`docs/resources/gno-security-guide.md`, gno `9f436b7`) and the spec's threat model
(Section 10). Every claim below has a test; the test names are in brackets.

## What the chain proves, and what it doesn't

Stiles proves that these exact steps, applied through this immutable harness to a fresh
instance of this immutable engine under these exact rules, produced this trace. It does not
prove that the production realm uses that engine, that the harness maps ops faithfully, that
the invariants are complete, or that untested scenarios are safe. Every status page says so.

## Checklist results for `r/stiles`

| Guide item | Result |
|---|---|
| Logic-data types declared in the realm | Yes: `Realm`, `RuleVersion`, `SuiteEntry`, `PassRef`. The only `/p/` type stored is `rules.RuleSet`, inside unexported state |
| Exported functions are pure reads or take `cur realm` | Yes. Every write is a crossing function that authenticates with `cur.Previous()` (never a caller-supplied `rlm`, never `unsafe.*`) |
| No exported value aliases internal state | Yes. Reads return strings, numbers, copies (`ActiveRules` returns `RuleSet.Copy()`) or fresh slices. `*Realm` is never returned |
| Interface parameters gated | n/a: the only caller-supplied values are the factory and the ledger getter (below) |
| No `/p/` higher-order types exposed | Yes. The one `avl.Tree` is an unexported package var |
| Pointers not treated as authorization | Yes |
| Payment guards | n/a: Stiles holds and moves no coins [`TestStilesHoldsNoCoins`, no-banker grep in `scripts/test.sh`] |
| No stored `realm` values | Yes. Admins are stored as addresses, realms as paths |

## Hypothesis (C): Stiles calls caller-supplied code on purpose

The design requires it: `Run` calls the realm's `/p/` factory and the harness's methods inside
Stiles' own transaction (spike A1). Under the guide's hypothesis (C), that code runs with Stiles'
storage authority. What a malicious harness can and can't do:

- **Write Stiles' state:** no. `/p/` code can't import `r/stiles`, and Stiles hands harness code
  only copies: a `RuleSet.Copy()`, copied args, addresses and a height [`TestHarnessPanicsAreContained`:
  a harness that mutates its args doesn't change the trace]. Nothing it returns is stored: Stiles
  turns errors into truncated strings.
- **Abort a run:** a panic in a `/p/` harness is recovered as a rejected step or failed invariant
  [`TestHarnessPanicsAreContained`, `TestPanickyInvariant`]. A broken factory or invariant list
  aborts with `ERR_HARNESS` and writes nothing [`TestBrokenHarnesses`]. A realm-declared harness
  runs under its own realm's authority, so its panics abort the run (spike finding 1); that only
  hurts the realm that registered it.
- **Forge Stiles events:** no. Events carry the emitting package's `pkg_path`; a harness's
  `FindingConfirmed` is attributed to the harness package [`z5_forged_event_filetest.gno`].
- **Burn gas:** yes, at the caller's expense. Caps on steps (32), invariants (9; the 870M worst case below was measured with 12, so it is conservative), suite size (10)
  and text (2,000 bytes) bound honest harnesses; the worst case allowed, registration and ten AddToSuite calls included, is about 870M gas
  [`z4_gas_worst_case_filetest.gno`], under the 3B block limit. Callers set `-gas-wanted`
  themselves (the web app asks for 2B on RunSuite).
- **Publish markup or fake IDs:** no. Invariant IDs must be 1-16 of `A-Z 0-9 -`, unique and not
  `RULES-REPRODUCE`; severities must be defined; every invariant needs a Check and a one-line
  description without `|` or a backtick. Anything else aborts with `ERR_HARNESS`
  [`TestMalformedInvariantsRefused`]. Errors from harness code are read under `recover`.

The ledger getter is realm-declared, so it runs under the target realm's authority (borrow rule
#1) and can't write Stiles' state. A dishonest getter can still lie about its own ledger, which
is why the live audit only proves consistency with what the realm reports. Pages never call the
getter: the audit section shows the saved checkpoint, so a getter that panics can't take a
realm's page down [`TestAuditRenderAbortsOnLedger`].

## Other properties tested

- Registration only by the realm itself; users are refused [`TestRegisterRejectsUser`].
- Successor links need the predecessor admin's direct confirmation, so they can't be claimed or
  blocked by another realm [`TestSuccessorLink`]. Until then a realm's claimed predecessor is
  only a claim: `PredecessorOf` and `SummaryJSON.prev` stay empty, and pages say "claims to
  succeed" [`TestPredecessorNeedsConfirmation`, `TestAuditSquatterPredecessor`,
  `TestAuditUnconfirmedPredecessorShown`].
- Regressions follow the whole line, not one generation: a successor inherits every regression
  its predecessor was required to keep, plus one for each invariant first broken on the
  predecessor, so a bug fixed in v2 can't quietly return in v3 [`TestLineageKeepsRegressions`,
  `TestAuditSecondGenerationDodge`]. An invariant the line already broke keeps the scenario that
  first broke it, so there is at most one required scenario per invariant: with at most 9
  invariants plus RULES-REPRODUCE, the regressions always fit an empty suite (10), however long
  the line, and filing more findings can't block a link [`TestLineNeverOutgrowsItsSuite`,
  `TestSuccessorCannotBeBlockedByFindings`, `TestRegressionsFitAnEmptySuite`]. The successor's
  harness must still declare every broken invariant, or the link is refused with
  `ERR_MISSING_INVARIANT`; that its Check is meaningful is the honest-harness assumption below.
  A link that would drop a regression because the successor's suite is full is refused with
  `ERR_SUITE_FULL` [`TestInheritanceNeedsRoom`]; confirm a successor before adding to its suite.
- A realm's promises are listed once, at registration and when a rule version activates, and
  pages show that list; a harness can't change what a page claims between runs.
- RUN, FINDING and SUITE_PASS records carry the hash of the evidence they summarise, so the
  hash chain binds the trace and not just the verdict [`TestAuditRecordsDoNotBindEvidence`].
  A rule version's activation is itself a record (`RULES_ACTIVATED`) [`TestActivationIsRecorded`].
- Declared engine and harness paths must be plain `gno.land/p/<ns>/<name>` paths (a-z, 0-9,
  `_`, `-`), so they can't carry markup, newlines or another host into pages and links
  [`TestRegisterGuards`]. The web app links only such paths.
- Reads stay bounded: `RealmsJSON(from, limit)` and `FindingIDsPage(from, limit)` page at 50,
  realm pages and `SummaryJSON` show the newest 50 findings and 20 rule versions with the
  totals [`TestReadsAreBounded`]; the vault lists its newest 50 enrollments and Tavern Points
  pages its patrons 50 at a time.
- Scenario args may use only `A-Z a-z 0-9 _ . : -`, `wait` never takes an actor, and every
  accepted scenario re-encodes to itself, so stored text can't carry markup, shell quotes or
  a second meaning [`TestParseErrors`, `TestCanonicalRoundTrip`].
- Pages never echo a raw URL path; free-text table cells escape markdown and anything that
  could autolink (`:`, `@`, `www.`), and the only other
  strings rendered are validated (paths, IDs, invariant IDs, canonical scenarios); the reproduce command is only
  printed when every character is shell- and Gno-string-safe [`TestRenderEscaping`].
- Run and finding IDs have exactly one spelling (`run-12`, never `run-012`) [`TestStrictIDs`].
- The live audit checks that each ledger record carries the next sequence number, that its rule
  version is the one active at its height, that heights never go back, and that its points
  match the rules; mismatches are reported by real ledger position, so a forged sequence
  number can't hide one [`TestAuditLiveChecksVersionsAndCoverage`, `TestAuditSeqZeroHidesMismatch`].
  `RecordLiveAudit` saves the progress as a hash-linked record, 100 ledger records per call
  [`TestRecordLiveAudit`].
- The vault refuses a realm whose rules are about to change (`RULE_CHANGE_PENDING`), as well as
  any realm that isn't VERIFIED [`TestEnrollFollowsStiles`, `TestEnrollRefusesPendingRules`].
- Rule changes wait `MinDelay` (floor 10 blocks; the demo uses 20 on v1 and 25 on v2) and are visible as `RULE_CHANGE_PENDING`
  [`TestProposeRulesAuthorization`, `TestActivationByHeight`].
- Status is computed, never set [`TestStatusTransitions`, `TestSuiteV1ThenFixedV2`].
- Runs and findings never duplicate, including whitespace variants [`TestRunDedupe`].
- Random-scenario fuzz: Simulate never writes and is deterministic; Run appends exactly its own
  records; the hash chain verifies; the fixed v2 engine never breaks a promise over 300 random
  scenarios [`TestFuzzStilesState`].
- A full RunSuite leaves the production realm's state byte-identical [`z1_demo_v1_filetest.gno`].

## Known limits (stated, not fixed)

- A dishonest or weak harness can still earn VERIFIED; the harness path is in every record and
  page so readers can check it.
- Findings are public immediately; a live realm's bug is visible to attackers once confirmed.
- **VERIFIED is per realm, not per engine.** Engine and harness paths are what the realm
  *declared*; Stiles runs the factory it was handed and cannot check which package it came
  from, so pages label them "declared". Keying status by engine path would let any realm that
  declares the same path inherit or block a status, so Stiles doesn't.
- The admin named at registration is unconfirmed until it makes an admin call; pages say so.
- Storage: records, runs and findings are chunked lists (32 lines per chunk) and run/finding
  dedupe is an avl tree, so a write rewrites one chunk and an O(log n) path. Measured on an
  in-memory node, a Run costs 20.8M gas on a fresh realm and 26.1M after 300 earlier runs.
- One live audit reads at most 100 ledger records (200 records measured 175–218M gas, at the
  200M query limit). The free `AuditLive` continues from the saved checkpoint, so a long ledger
  needs repeated `RecordLiveAudit` calls; the page says where the audit stopped. Saved mismatch
  notes quote the realm's own ledger, so each is cut to 200 bytes of printable text. Scoring is
  incremental (O(n log n) per pass).
- `tavernpoints` takes its admin from the `addpkg` origin. Test runners load realms without an
  origin, so there the first direct user call to `RegisterWithStiles` becomes admin; that
  fallback panics on any chain but `dev`.
- Whoever files the first finding for a broken invariant picks the scenario a successor
  inherits for it. It can't hide the attack: anyone can still run it against the successor.
