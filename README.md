# Stiles

**Realms make promises. Anyone can try to break them on-chain. The chain keeps score.**

Stiles is an integrity protocol for Gno realms. A realm publishes versioned rules and the
promises (invariants) its logic keeps. Anyone can submit a scenario, a line of text such as
`attacker quest q1; attacker quest q1`, and Stiles runs it **inside a transaction**, against a
**fresh sandbox** of the realm's immutable engine, checking every promise after every step.
The verdict becomes an append-only, hash-linked record that other realms query in one line
before they trust that realm.

```go
if !stiles.IsVerified(target) { panic("NOT_VERIFIED: " + stiles.StatusOf(target)) }
```

## What Stiles proves, and what it doesn't

It proves that these exact steps, applied through this immutable harness to a fresh instance
of this immutable engine under these exact rules, produced this trace, and that a promise held
or broke. Anyone can reproduce that for free with one read-only query.

It does **not** prove that a realm is safe, that the production realm uses the engine it
declares, that the harness maps ops faithfully, or that the promises are complete. Every status
ships with a sentence saying exactly what was tested. Details: [SECURITY.md](SECURITY.md).

## Why it needs Gno

- **Immutable, readable code** makes a package path a permanent piece of evidence: "engine
  `p/…/tavernpoints/v1` broke INV-2" stays true forever.
- **Logic/state split** makes sandboxes free: a `/p/` engine can be instantiated inside any
  transaction, attacked and thrown away. No fork, no snapshot, no rollback.
- **Capabilities** isolate the sandbox: harness code never receives a realm value, so it can't
  get a banker or write anyone's state.
- **The chain is the judge**: the verdict is consensus output, not an uploaded report.

## The demo: Tavern Points

A rewards realm with two real bugs in v1: claiming exactly your balance isn't recorded (pay
twice), and quest nonces aren't checked (replay for points). Stiles confirms both on-chain;
v2 fixes them and passes the same suite; a vault refuses v1 and accepts v2.

| | v1 | v2 |
|---|---|---|
| Suite S1–S6 | **FAIL 2/6**: INV-4, INV-2 (double claim), RULES-REPRODUCE (replay) | **PASS 6/6** |
| Status | VIOLATION_CONFIRMED, then SUPERSEDED | VERIFIED |
| Tavern Vault | refused | accepted |

Run the whole thing on a local node (deploys every package, then plays the demo):

```sh
./scripts/e2e.sh
```

Runbook for the video: [docs/DEMO.md](docs/DEMO.md).

## Reproduce a run

Every run page shows its own command. On a local chain:

```sh
gnokey query vm/qeval -remote 127.0.0.1:26657 \
  -data 'gno.land/r/stilesdev/stiles.Simulate(`gno.land/r/stilesdev/tavernpoints/v1`, `attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100`)'
```

The output equals the stored trace (`RunTrace(id)`) while the same rules are active, and its
evidence hash recomputes from the trace.

## Layout

| Path | What |
|---|---|
| `gno/p/stiles/rules` | Rulebook format and evaluator: Parse/Encode, Score, Replay, Totals, Diff |
| `gno/p/stiles/spec` | Scenario language, actor aliases, the Harness contract |
| `gno/r/stiles` | The Stiles realm: registry, rule versions, suites, Run/RunSuite/Simulate, findings, records, status, Render pages, AuditLive, JSON reads |
| `gno/p/tavernpoints/v1`, `/v2` (+ `/harness`) | Demo engines (v1 vulnerable, v2 fixed) and their harnesses |
| `gno/r/tavernpoints/v1`, `/v2` | Thin production realms |
| `gno/r/tavernvault` | Consumer: enrols only VERIFIED realms |
| `apps/web` | Web app (Next.js): reader and signer over the same reads ([README](apps/web/README.md)) |
| `spikes/` | Phase 0 assumption tests ([results](spikes/README.md)) |
| `e2e/` | End-to-end demo on an in-memory gno.land node |
| `scripts/` | `test.sh`, `e2e.sh`, `spikes.sh`, `deploy.sh`, `seed.sh`, `dev-chain.sh` |

Package paths use the placeholder namespace `stilesdev`; `scripts/deploy.sh` swaps in the real one.

## Tests

```sh
./scripts/test.sh      # gno fmt, lint, no-banker check, every Gno test and filetest
./scripts/e2e.sh       # deploy + full demo on an in-memory node
./scripts/spikes.sh    # Phase 0 assumptions
(cd apps/web && npm test && npm run typecheck && STILES_ALLOW_DEV_DEFAULTS=1 npm run build)
(cd apps/web && npm run test:e2e)   # browser signing test; needs the app and a seeded local chain
```

The scripts need a gno checkout at `../tools/gno` (or `GNO_SRC`) with `gno` and `gnokey`
installed from it: `go install ./gnovm/cmd/gno ./gno.land/cmd/gnokey` there, plus
`(cd contribs/gnodev && go install .)` for the local chain (`scripts/dev-chain.sh`). The
gno commit every test was run on is `9f436b7`; CI (`.github/workflows/ci.yml`) pins it.

More: [build plan](PHASES.md), [integration guide](docs/INTEGRATION.md),
[security review](SECURITY.md), [deployments and measured costs](DEPLOYMENTS.md).
