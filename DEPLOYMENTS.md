# Deployments

Nothing is deployed yet. The Onyx deploy waits for a go-ahead: it publishes packages and
needs a funded testnet key. Everything below was measured on an in-memory gno.land node by
`scripts/e2e.sh` (gno `9f436b7`), which deploys with the same `addpkg` order as `scripts/deploy.sh`.

## How to deploy (Onyx)

```sh
NS=<your address namespace> ./scripts/deploy.sh          # dry run: prints the commands
NS=<your address namespace> GO=1 ./scripts/deploy.sh     # broadcast
NS=<your address namespace> GO=1 ./scripts/seed.sh       # register v1, add S1-S6
```

Onyx block time, measured Dec 8 (heights 1,708,394 to 1,708,594): **3.8 s per block**. v2's
`minDelay` is the floor, 10 blocks, so a rule change activates about 38 s after its proposal.
In the video, propose right after v2 registers (about 2:05) to see the flip by about 2:43.

Onyx's RPC sits behind Cloudflare, which sometimes answers automated requests itself; the
deploy commands may need a retry.

## Measured costs (local node)

| Transaction | Gas | Storage |
|---|---|---|
| addpkg `r/stiles` | 90.5M | 103.7 KB |
| addpkg all ten packages | 196M total | 184 KB total |
| `RegisterWithStiles` (v1) | 13.7M | 6.9 KB |
| `AddToSuite` | 11–13.5M | ~1 KB |
| `Run` (S5, two findings) | 23.0M | 4.0 KB |
| `RunSuite` (v1, 6 scenarios, fails 2) | 44.2M | 6.3 KB |
| `ConfirmSuccessor` (inherits 6 scenarios) | 42.8M | 4.9 KB |
| `ProposeRules` | 11.9M | 2.8 KB |
| `RunSuite` (v2, 6/6) | 41.4M | 9.0 KB |
| `Enroll` (vault) | 6.8M | 0.4 KB |

Storage deposit is 100 ugnot per byte, so a Run costs about 0.4 GNOT and deploying everything
about 18.4 GNOT.

## Deployed paths and transaction hashes

| Package | Path | Tx hash |
|---|---|---|
| (fill in after deploy) | | |
