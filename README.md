# Stiles

An integrity protocol for Gno realms. A realm publishes versioned rules and
invariants; the chain runs adversarial scenarios against a fresh sandbox of the
realm's logic; every result becomes an append-only integrity record that other
realms can query before they trust it.

Build plan: [PHASES.md](PHASES.md). Phase 0 results: [spikes/README.md](spikes/README.md).

## Layout

| Path | What |
|------|------|
| `gno/p/stiles/rules` | Rulebook format and evaluator: Parse/Encode, Score, Replay, Totals, Diff |
| `gno/p/stiles/spec` | Scenario language, actor aliases, the Harness contract |
| `gno/r/stiles` | The Stiles realm: registry, rule versions, suites, records, status, reads |
| `spikes/` | Phase 0 assumption tests (GnoVM filetest + in-memory chain) |
| `scripts/test.sh` | fmt, lint, no-banker check, all Gno tests |
| `scripts/spikes.sh` | Phase 0 spikes, including the in-memory chain |

Package paths use the placeholder namespace `stilesdev`
(`gno.land/r/stilesdev/stiles`); deployment swaps in the real address namespace.

## Running the tests

The scripts need a gno checkout at `../tools/gno` (or set `GNO_SRC`) with `gno`
installed from it:

```sh
git clone https://github.com/gnolang/gno ../tools/gno
(cd ../tools/gno && go install ./gnovm/cmd/gno ./gno.land/cmd/gnokey)
./scripts/test.sh
```
