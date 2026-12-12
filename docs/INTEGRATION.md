# Integrating with Stiles

Two surfaces: **be verified** (realm developers) and **consume verification** (vaults,
launchpads, reward hubs, front ends).

## Consume verification: one line

```go
import "gno.land/r/<ns>/stiles"

if !stiles.IsVerified(target) {
	panic("NOT_VERIFIED: " + stiles.StatusOf(target))
}
```

Other reads, all free and non-crossing: `StatusOf`, `Flags` (e.g. `RULE_CHANGE_PENDING`),
`ScopeSentence`, `OpenFindings(path, spec.High)`, `ActiveRules`, `ActiveVersion`,
`PendingRules`, `Latest`, `RecordsText`, `RunTrace`, `RunSummary`, `FindingText`,
`AuditLive(path, from, limit)`, `VerifiedSince` (the block of the suite pass behind VERIFIED,
0 if not verified: require a minimum age), `Coverage` (the invariant IDs the realm checks: make
sure the promise you rely on is one of them), `FindingIDsPage(path, from, limit)` / `FindingCount(path)`, `PredecessorOf` (a link the predecessor's
admin confirmed) vs `ClaimedPredecessor` (what the realm named; only a claim), and
`RealmsJSON(from, limit)` (pages of up to 50) / `SummaryJSON` / `RunJSON` for front ends.
`RecordLiveAudit(path)` is the one write here: anyone can call it to save the next 100 records
of the live audit as a hash-linked record.

Statuses: UNREGISTERED, REGISTERED, UNTESTED, **VERIFIED**, OUTDATED, VIOLATION_CONFIRMED,
SUPERSEDED. Only VERIFIED makes `IsVerified` true. To refuse realms mid rule change, also
check that `Flags(target)` doesn't contain `RULE_CHANGE_PENDING`.

## Be verified: the contract

1. Put logic in a `/p/` engine whose methods take an explicit actor address. Keep the realm a
   thin wrapper that supplies `cur.Previous().Address()` and `runtime.ChainHeight()`.
2. Score through `rules.Score`, so the engine can't drift from the published rulebook.
3. Ship a `/p/.../harness` beside each engine version, with `New() spec.Harness` as a top-level
   function. See `gno/p/tavernpoints/v2/harness` (about 120 lines).
4. Expose `Ledger(from, limit int) []rules.ActionRecord` from the realm (returns a copy).
5. Version your paths (`/v1`, `/v2`). Never `private`.
6. Register from the realm itself:

```go
func RegisterWithStiles(cur realm) {
	if !cur.Previous().IsUserCall() || cur.Previous().Address() != admin {
		panic("admin only")
	}
	stiles.Register(cross(cur), admin, enginePath, harnessPath, harness.New, Ledger,
		"checkin=10/cd100; quest=50/unique; cap=1000", 20, "") // prev = "" for the first version
}
```

Then, as the admin: `AddToSuite(path, scenario, class)` for each scenario, and anyone can
`RunSuite(path)`.

## Harness rules

- Live in a `/p/` package. A realm-declared harness runs under its realm's authority, so any
  panic in it aborts the whole run.
- Never import a realm, hold a realm value or use a banker.
- Return errors rather than panic (a panic is recovered and recorded, but errors read better).
- Be deterministic: no map iteration order, no chain height except the `height` argument.
- At most 9 invariants, unique IDs. `RULES-REPRODUCE` is added by Stiles.
- Keep per-action work bounded. The demo engine scores against its whole action log, so its
  gas grows with every action (fine for a demo); a production engine should index what it
  checks (per-actor state, used nonces) instead of scanning history.

## Rules text

`kind=points[/cdN][/unique]` entries separated by `;`, plus optional `cap=N`, e.g.
`checkin=10/cd100; quest=50/unique; cap=1000`. At most 16 actions, points 0..10,000.
Changes go through `ProposeRules` and activate after the realm's `minDelay` (at least 10
blocks); `CancelRules` withdraws a pending version.

## Scenario language

Steps separated by `;`. Each is `actor op args…` or `wait N`. Actors: `admin`, `alice`,
`attacker`, `bob`, `carol` (hash-derived addresses nobody holds a key for). At most 32 steps,
4 args, 2,000 bytes. Whitespace variants are the same scenario.

## Fixing a confirmed bug

Engines are immutable, so a finding is permanent. Deploy v2 and register it with `prev = v1`
(same admin); then v1's admin calls `ConfirmSuccessor(v1, v2)` directly, before adding to v2's
suite. v2 inherits one regression scenario per invariant v1 broke (the scenario of its first
finding), then v1's suite while room remains; v1 shows SUPERSEDED with `VIOLATION_HISTORY`.

The link is the admin's choice: a v2 that never names v1, or is never confirmed, is judged on
its own suite and does not inherit v1's findings. Consumers who care should check a realm's
`prev` (in `SummaryJSON`) and whether its predecessor shows SUPERSEDED.
