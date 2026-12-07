# Security review (Phase 7)

Reviewed Dec 7, 2026 against the Gno security guide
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
- **Burn gas:** yes, at the caller's expense. Caps on steps (32), invariants (12), suite size (10)
  and text (2,000 bytes) bound honest harnesses; the worst case allowed is 742M gas
  [`z4_gas_worst_case_filetest.gno`], under the 1B RunSuite default and the 3B block limit.

The ledger getter is realm-declared, so it runs under the target realm's authority (borrow rule
#1) and can't write Stiles' state. A dishonest getter can still lie about its own ledger, which
is why the live audit only proves consistency with what the realm reports.

## Other properties tested

- Registration only by the realm itself; users are refused [`TestRegisterRejectsUser`].
- Successor links need the predecessor admin's direct confirmation, so they can't be claimed or
  blocked by another realm [`TestSuccessorLink`].
- Rule changes wait `MinDelay` (floor 10 blocks) and are visible as `RULE_CHANGE_PENDING`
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
- Records, runs and findings live in per-realm slices; a realm with thousands of runs would make
  each write re-encode a large array. Hackathon scale is far below that; chunking is post-hackathon.
- `tavernpoints` falls back to gno's default test caller as admin when no origin is set. That
  only happens in test runners; on chain `addpkg` always sets the origin.
