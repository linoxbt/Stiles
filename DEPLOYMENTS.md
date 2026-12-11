# Deployments

Nothing is deployed yet. The Onyx deploy waits for a go-ahead: it publishes packages and
needs a funded testnet key. Everything below was measured on an in-memory gno.land node by
`scripts/e2e.sh` (gno `9f436b7`), which deploys with the same `addpkg` order as `scripts/deploy.sh`.

## How to deploy (Onyx)

```sh
NS=<your address namespace> ./scripts/deploy.sh          # dry run: prints the commands
NS=<your address namespace> GO=1 ./scripts/deploy.sh     # broadcast (gnokey asks for the key password)
NS=<your address namespace> GO=1 ./scripts/seed.sh       # register v1, add S1-S6
```

Both scripts are safe to re-run: packages already on chain, the registration and scenarios
already in the suite are skipped. The key (`KEY`, default `stiles-admin`) must be the one that
deploys: the Tavern Points realms make their deployer the admin. Fees are computed from the
gas at Onyx's minimum price (1 ugnot per 1,000 gas), and each addpkg caps its storage deposit
at 50 GNOT (`MAX_DEPOSIT`).

Onyx block time, measured Dec 8 (heights 1,708,394 to 1,708,594): **3.8 s per block**. v2's
`minDelay` is 25 blocks, so a rule change activates about 95 s after its proposal (v1's is 20).
In the video, propose right after v2 registers (about 2:05) and cut the wait with an on-screen
"25 blocks later" label.

Onyx's RPC sits behind Cloudflare, which sometimes answers automated requests itself; the
deploy commands may need a retry.

## Web app (Vercel)

The Vercel project `stiles` in the `linoxbt1` workspace is linked to `linoxbt/Stiles`, builds
`apps/web` with Node 22 and redeploys on every push to `main`
(https://stiles-delta.vercel.app; the `-linoxbt1` aliases sit behind Vercel login). Its chain settings are Onyx (`NEXT_PUBLIC_CHAIN_ID`,
`NEXT_PUBLIC_GNO_RPC`, `NEXT_PUBLIC_GNOWEB`); `NEXT_PUBLIC_STILES` holds the placeholder
`gno.land/r/stilesdev/stiles` until the Onyx deploy. After it, set `NEXT_PUBLIC_STILES` to the
deployed `gno.land/r/<ns>/stiles` and redeploy: the values are baked in at build time.

`apps/web/netlify.toml` is kept for the Netlify project `stiles-gno`, which was set up but
never deployed.

## Measured costs (local node, Dec 10)

From `scripts/e2e.sh`, after the audit fixes:

| Transaction | Gas | Storage |
|---|---|---|
| addpkg `r/stiles` | 117.7M | 127.5 KB |
| addpkg all ten packages | 229M total | 209 KB total |
| `RegisterWithStiles` (v1) | 14.3M | 9.4 KB |
| `AddToSuite` | 11.9–14.4M | ~1 KB |
| `Run` (S5, two findings) | 29.7M | 10.4 KB |
| `RunSuite` (v1, 6 scenarios, fails 2) | 60.8M | 18.3 KB |
| `ConfirmSuccessor` (2 regressions + 4 suite scenarios) | 51.1M | 4.9 KB |
| `ProposeRules` | 12.6M | 2.8 KB |
| `RunSuite` (v2, 6/6) | 59.3M | 19.1 KB |
| `Enroll` (vault) | 7.6M | 0.4 KB |

Storage deposit is 100 ugnot per byte, so a Run locks about 1 GNOT, a six-scenario RunSuite
about 1.9 GNOT, and deploying everything about 21 GNOT. Fees are small next to that: a Run
sent from the web app pays 0.15 GNOT (150M gas wanted), a RunSuite or ConfirmSuccessor 1 GNOT.
A Run grows from about 21M to 26M gas after 300 runs on the same realm (the dedupe index is
an AVL tree). The cap-limited worst case, ten 32-step scenarios in one RunSuite, is about
870M gas ([SECURITY.md](SECURITY.md)).

## Deployed paths and transaction hashes

| Package | Path | Tx hash |
|---|---|---|
| (fill in after deploy) | | |
