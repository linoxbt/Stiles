# Phase 0 spikes: results

All seven assumptions hold. No fallback is needed. Run on Nov 28, 2026 against gno
`9f436b731621c782895e81897f33e265d73afef0` (Nov 27, 2026), with Go 1.25.9.

Run everything with `scripts/spikes.sh`:
- **`gno test`:** runs the filetest `r/target/filetests/z1_register_run_filetest.gno` in the GnoVM test runner.
- **In-memory chain:** runs `chain/testdata/phase0.txtar` on an in-memory gno.land node, through `chain/stiles_spike_test.go`.

| # | Assumption | Result | Evidence |
|---|------------|--------|----------|
| A1 | A stored `/p/` factory can be called later with no realm boundary; harness panics are recoverable | Holds | `harness.New` is stored in Stiles at registration and called in `Run`. The `boom` step panics inside the harness and becomes `rejected(PANIC: boom from harness)`; the run continues. Shown in both the filetest and a real transaction |
| A2 | `qeval` of Simulate builds a fresh harness and runs it with no write error | Holds | `qeval Simulate(...)` returns the full trace; `RunCount()` is unchanged afterwards. `Simulate(...) == LastRun()` is `true`, so the free preview equals the stored trace (T-ST-14) |
| A3 | A realm's crossing function can call `stiles.Register(cross(cur), …)` with function-value arguments | Holds | `target.RegisterWithStiles` passes `harness.New` and its own `Ledger`. Syntax: `fn(cross(cur), …)`; `main` in filetests is `func main(cur realm)` |
| A4 | Gas for a 32-step scenario with 5 invariants stays under ~50M | Close: 57.7M | 32 steps × 5 O(n²) invariant checks = 57,683,700 gas. That's under the 3B block limit, so the caps stay. Raise the web app's Run default to 100M and size RunSuite from measurements in Phase 2 |
| A5 | A stored realm-declared getter can be called later and runs under the target's authority | Holds | `Audit` calls the stored `Ledger` in a filetest and through `qeval`. In the filetest, `Ledger` increments the target's own counter, which proves it runs as the target (borrow rule #1) |
| A6 | A factory from a private package can't be stored in Stiles | Holds, more strictly than assumed | A private realm's `RegisterWithStiles` fails with `cannot persist object from the private realm`. A `private = true` `/p/` package can't be deployed at all (`invalid package`), so no harness can be private |
| A7 | A transaction that panics can still be broadcast and gets a hash | Holds | With `-simulate skip`, the duplicate `RegisterWithStiles` is included at height 7 with a TX HASH and the panic message. With the default `-simulate test`, gnokey refuses to broadcast, so the demo must skip simulation for Tx 4 |

## Measured costs (in-memory node)

| Call | Gas used | Storage delta |
|------|----------|---------------|
| `RegisterWithStiles` (stores factory + getter) | 4,100,830 | 1,309 B |
| `Run`, 5 steps × 5 checks | 5,292,123 | 541 B |
| `Run`, 32 steps × 5 O(n²) checks | 57,683,700 | 545 B |
| Panicking call broadcast with `-simulate skip` | 2,337,195 | none |

## Findings that change the build

1. **Harnesses must be `/p/`, but Register can't tell.** A realm-declared factory registers fine. Its harness then runs under the target realm's authority, so a panic in it crosses a boundary and aborts the whole Run (`boom from realm harness`). That only hurts the registering realm, whose runs can never complete. Phase 1 documents it in the harness rules; there is no way to check a function value's package at runtime.
2. **Cross-realm panics can't be recovered.** The duplicate-registration panic in the filetest crossed from `r/stiles` back to the caller and aborted the transaction despite a `recover` (V5). Stiles' own checks therefore abort the caller's transaction, which is the intended behaviour for guards.
3. **`OriginCaller` lives in `chain/runtime/unsafe`, which warns about tx.origin phishing.** The spec's successor rule (`OriginCaller() == prev.Admin`) could be satisfied by a malicious realm that v1's admin happens to call. Recommended for Phase 1: a two-step link, where v2 registers with `prev` and v1's admin confirms with a direct user call (`cur.Previous().IsUserCall()` and address == admin).
4. **`qeval` quoting:** in txtar scripts, wrap Gno string arguments in backticks; the script runner strips double quotes after a space. Expressions run inside the package, so later calls need no package prefix.
5. **Getters in queries:** a getter that writes its own state doesn't error under `qeval`; the write is simply discarded. AuditLive results are therefore read-only even when the getter isn't.
