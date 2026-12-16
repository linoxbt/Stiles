# Deployments

## Gno mainnet (deployed Dec 16, waiting for GPAS review)

Chain `gnoland-1`, RPC https://rpc.gno.land:443. Deployed from the same key as the live Onyx deployment,
namespace `g163mvadwwuelhs7ygjxzedlkcyyc8le5mv0h2yv`, from commit `0c85902` (all audit fixes; `scripts/test.sh` passed
before the deploy). Mainnet's code submission policy is also `inert`: the ten packages are parked until a
GPAS approver enables them, and gnoweb shows "not found" until then. Fees: 4 GNOT; 46 GNOT left for the storage
deposit on enabling and for seeding.

Mainnet deployment link: https://gno.land/r/g163mvadwwuelhs7ygjxzedlkcyyc8le5mv0h2yv/stiles
Mainnet realm path: `gno.land/r/g163mvadwwuelhs7ygjxzedlkcyyc8le5mv0h2yv/stiles`

Once enabled: `NS=g163mvadwwuelhs7ygjxzedlkcyyc8le5mv0h2yv KEY=stiles-admin REMOTE=https://rpc.gno.land:443 CHAINID=gnoland-1 GO=1 ./scripts/seed.sh`,
then replay the demo (`docs/DEMO.md`) with the same REMOTE and CHAINID.

| Package | Height | Tx hash |
|---|---|---|
| `p/.../stiles/rules` | 2324297 | `Y32cm/bRrMpC71wBTXS2xgHfmDfULmHcGpOeCbtDEPQ=` |
| `p/.../stiles/spec` | 2324298 | `drHYP1T2RNvlRb868FSANOf866X3E5eyW3ZgB9+ZCwE=` |
| `r/.../stiles` | 2324299 | `2indrwEcNWZ0Ie1uvVdwvs2MKvKPluufmqhEJSwHQWQ=` |
| `p/.../tavernpoints/v1` | 2324300 | `bpbv0fpX+E27Nid2F6qWkfwkW7Y75V9bYZJKTM/30pY=` |
| `p/.../tavernpoints/v1/harness` | 2324301 | `/ZzFwKEH+lABvbgUbHLckDO+3pCjYNtEwoEbnGSuaYc=` |
| `r/.../tavernpoints/v1` | 2324302 | `5uPCRVP4BvsUjaN2sCZm+2rV5YyWSc3pZ7aZM/oeujA=` |
| `p/.../tavernpoints/v2` | 2324303 | `B1/SnVaKHeQPrCg18AkCtCaBABW8Ova1jUBIvWoQgRg=` |
| `p/.../tavernpoints/v2/harness` | 2324304 | `lJgDLPP6bfNOqmjig4FKv0/LZXBSQEiRBgjPVYQ9RGw=` |
| `r/.../tavernpoints/v2` | 2324305 | `2P8vJEP+XzWtD8OAbJo+tuB1xrnt/+6Dn5zNe9bBU0w=` |
| `r/.../tavernvault` | 2324306 | `zusKAZt0iQM4w+3Q+EHgCmgqgMRhxaR+wDJ1+T3naRQ=` |

## Second Onyx namespace: enabled and demo replayed (Dec 16)

The gno core team enabled all 10 parked packages under `g1hwq96k2m4ault3ncptcfwxj4rphkqfxtl3ap32`.
On Dec 16 they were seeded (`seed.sh` with `stiles-admin2`) and the full `docs/DEMO.md` sequence was
replayed with two keys: `stiles-admin2` as admin, `stiles-judge` (`g1vrjhp3dfygkpr5e74eq0ln7q2m2mg4r5hzvzah`)
as the outside tester. End state: v1 `SUPERSEDED` (3 High findings), v2 `VERIFIED` under rules v2.
The live site still reads the Dec 11 deployment, on purpose: the video and the submission quote its blocks.
Gnoweb: https://onyx.testnets.gno.land/r/g1hwq96k2m4ault3ncptcfwxj4rphkqfxtl3ap32/stiles

| Step | Signer | Height | Tx hash |
|---|---|---|---|
| Register v1 | admin2 | 1899554 | `HLfgf95pq+3oiRSdCnziV4KLDhPA3jO2tUwZxs9PY6Y=` |
| Add S1–S6 to the suite | admin2 | 1899555–1899560 | last: `WIlW6KJJxx4fKOnFARGAb4MKak+Tb0A6gK8hDu206F8=` |
| 1 `Quest(q1)` on v1 | judge | 1899568 | `gWQYQ8in558NHAXVNkY+bEb6+wGffn/oVpF3qfEzBaQ=` |
| 2 `Run` double-claim on v1 | judge | 1899569 | `YkgXit5AOQ+6nWx02HJmNBNaGnp4OsHn2FII5VijAEc=` |
| 3 `RunSuite(v1)`: VIOLATION_CONFIRMED | judge | 1899570 | `LdEV/niJ8XyfR6C/78JJfvTBz4vzUkse8Xo7YuHAcQA=` |
| 4 vault `Enroll(v1)`: refused, `NOT_VERIFIED: VIOLATION_CONFIRMED` | judge | 1899571 | `dGLH2fA+BAVxfPIa2jdGmXFPix2a0IjQF0b7r3W8q3g=` |
| 5 Register v2 | admin2 | 1899572 | `BsKr/XdJPJM45k90ICp7V2IV1CuUx3ItRkk35lrWfFM=` |
| 5a `ConfirmSuccessor(v1, v2)` | admin2 | 1899573 | `MlgoTVlq6qZGy7RluoSOg/qz3+VOMdXkA4H6nO84kyc=` |
| 5b `ProposeRules(v2)`: quest 50 → 40 | admin2 | 1899574 | `jBGV3jD7tdAZFWdOEeC5HciscuKw1bNWVnnWVPGRoFA=` |
| 6 `RunSuite(v2)`: VERIFIED | judge | 1899589 | `LTZBZ/qtt3b3GrB7441TtlWT/Ejnn+Am31f06fxoM1I=` |
| (rules v2 activate; v2 flips to OUTDATED with no tx) | | 1899601 | |
| 6b `RunSuite(v2)` again: VERIFIED | judge | 1899603 | `dAHB4ZzIjNU5BP5/d10P95TCtDfpCfoXOQTvVsnEe2M=` |
| 7 vault `Enroll(v2)`: accepted | judge | 1899604 | `s+3aDJn2e4z+b4L8rlrzgaTfmJ7rBOwT8Q/HPBxPiBA=` |
| 8 `RecordLiveAudit(v1)` | judge | 1899605 | `djMIkI/BGfL1wkOXKGChGlpZZgSfAZoPGpgIWeSXrWA=` |

Cost note: the fee is charged on `-gas-wanted`, not on gas used, and failed transactions still pay
it. `RunSuite` with 6 scenarios used about 70M gas; each run also locks about 2 GNOT of storage
deposit for its records. Budget about 2.5 GNOT per suite run, not the 2B-gas worst case.

## Status (Dec 12)

The live site reads the **Dec 11 deployment** below. Its contracts are the `gno/` tree as of
commit `4d7577b`, before the second audit's contract fixes (commit `58879a4`).

The fixed contracts were published on Dec 12 under a second namespace,
`g1hwq96k2m4ault3ncptcfwxj4rphkqfxtl3ap32` (heights 1801557–1801566), but they are not live:
between the two deploys Onyx switched its VM parameter `code_submission_policy` to `inert`.
Since then every new package is parked until one of the chain's `pkg_approvers` (the gno core
team) enables it with `MsgEnablePackage`. The addpkg transactions succeed, charge no storage
deposit, and the packages appear only in `vm/qinertpaths`:

```sh
gnokey query params/vm:p:code_submission_policy -remote https://rpc.onyx.testnets.gno.land:443
gnokey query vm/qinertpaths -data gno.land/r/g1hwq96k2m4ault3ncptcfwxj4rphkqfxtl3ap32 -remote https://rpc.onyx.testnets.gno.land:443
```

The packages were first parked from commit `58879a4`. The final review's fixes (commit `d4c6110`)
changed `r/stiles` and both Tavern Points engines and realms; under the inert policy the original
submitter may replace a parked package, and those five were resubmitted on Dec 12 (table below,
"resubmitted" rows). The parked set now matches the code on `main`. To resubmit again after a later
change: `NS=g1hwq96k2m4ault3ncptcfwxj4rphkqfxtl3ap32 KEY=stiles-admin2 GO=1 ./scripts/deploy.sh`.

Once they are enabled: run `NS=g1hwq96k2m4ault3ncptcfwxj4rphkqfxtl3ap32 KEY=stiles-admin2 GO=1 ./scripts/seed.sh`,
replay the demo (`docs/DEMO.md`), set `NEXT_PUBLIC_STILES` on Vercel to
`gno.land/r/g1hwq96k2m4ault3ncptcfwxj4rphkqfxtl3ap32/stiles` and redeploy. The web app reads
both deployments; on the older one it hides "save the audit", which those contracts lack.

| Package (second namespace) | Height | Tx hash |
|---|---|---|
| `p/.../stiles/rules` | 1801557 | `JY1m/UKnwWdiLvN8Fp0wDosY/QOkLfA5GXuo6GaaaPI=` |
| `p/.../stiles/spec` | 1801558 | `Wov2bV+x/wzWaKD80oAiWSkQHNtFMCku+btnwdbMdDw=` |
| `r/.../stiles` | 1801559 | `ISqOo2gKbb2RWZgiA0ZsCRHvjcRthH64OTiLGDUyI9o=` |
| `p/.../tavernpoints/v1` | 1801560 | `DRS4S9/goJWCddciq4jlqGp1clAiahpl0zDpqLtdBPM=` |
| `p/.../tavernpoints/v1/harness` | 1801561 | `1/Lpf4RCEdyWt+CIdMTpku1MBUU0LQeWx8ZB/bjjW6I=` |
| `r/.../tavernpoints/v1` | 1801562 | `a0Dn4dfUKypL2suacPIDMZLmktKp0f4e2Z4etAV8de8=` |
| `p/.../tavernpoints/v2` | 1801563 | `6RiIQLd08RP/vMSp6IuYd9LH16kWdcMgOHaHrq6i814=` |
| `p/.../tavernpoints/v2/harness` | 1801564 | `FoFpfoxZF4McWghlabUSth2kIZxLYU8AqlVeTNRWOJI=` |
| `r/.../tavernpoints/v2` | 1801565 | `i6iVi0rzco8I8NsC5T6h2/71IUXtQeeCuqMuBjqDXPI=` |
| `r/.../tavernvault` | 1801566 | `nPNaJrcaPpZfow0FxCM1LKro5kGTWAIlJgJHiDaMx5c=` |
| `r/.../stiles` (resubmitted) | 1802941 | `REFS7mBWXjpzg3ye+UaUHmxTtnxAbrX3NzpJVTmm4yI=` |
| `p/.../tavernpoints/v1` (resubmitted) | 1802942 | `9D6w2SBIuS8T7PfRMXZJfRfDwy+ebAZC9ocNjmr4pR8=` |
| `r/.../tavernpoints/v1` (resubmitted) | 1802943 | `zVPqFYHjt/1CE9d/YU4x9Ac7NdcePemakUrw1OKn5mw=` |
| `p/.../tavernpoints/v2` (resubmitted) | 1802944 | `83fckPM50Ta7X7IhghjXzXZkfyJ1C97+Lg/BriXmCCE=` |
| `r/.../tavernpoints/v2` (resubmitted) | 1802945 | `Z2q1KhLv85qmsV5RF0/OrtXWxBARlkyAf7KsIhseNaU=` |

## Onyx (deployed Dec 11, live)

Namespace `g163mvadwwuelhs7ygjxzedlkcyyc8le5mv0h2yv` (the deploy key's address; it is the admin of both Tavern Points realms).
Explorer: https://onyx.testnets.gno.land/r/g163mvadwwuelhs7ygjxzedlkcyyc8le5mv0h2yv/stiles

| Package | Height | Tx hash |
|---|---|---|
| `gno.land/p/NS/stiles/rules` | 1789369 | `NrY5lXDpD7sSy3Hgce7gfsgsZsh5CRAAXlZcQB3g9lk=` |
| `gno.land/p/NS/stiles/spec` | 1789370 | `1aWvP8gr3WV+gZuj40IJNEplYxU/8/i2pti+3Q/XWPQ=` |
| `gno.land/r/NS/stiles` | 1789371 | `08LjPbv4SJE4BkKFqypMp9GDXRXpFFWzBumfqc+74Gs=` |
| `gno.land/p/NS/tavernpoints/v1` | 1789372 | `G/is5Fj90LdsjZwNWYVpAUpJFY0o75rsM8EqrCsouPk=` |
| `gno.land/p/NS/tavernpoints/v1/harness` | 1789373 | `FWd5jCpljSfpmh6oIRTLMSPUz2GlfrFWEdzgqNYkRfM=` |
| `gno.land/r/NS/tavernpoints/v1` | 1789374 | `G41kppnvF1hEvjlg8uD9b5N2Z45aK9qEnoXJP/q9d8U=` |
| `gno.land/p/NS/tavernpoints/v2` | 1789375 | `X9Js7lqnzV8157GOwKO81db3uge3qZR8o1bRqar2HiY=` |
| `gno.land/p/NS/tavernpoints/v2/harness` | 1789376 | `sihO9IVQCVspq3ykvUsdLebMbyv0l4TapBmWqWQiBJI=` |
| `gno.land/r/NS/tavernpoints/v2` | 1789377 | `xo3+7yi0IHy9uBzrvsWOxMqPvA5mLErtfUShAI0WdZI=` |
| `gno.land/r/NS/tavernvault` | 1789378 | `Q8cD2581IGhsckJ/J32DLggFqG4KrxLPLt+6uguh+qg=` |

(`NS` = `g163mvadwwuelhs7ygjxzedlkcyyc8le5mv0h2yv`.)

Seed (`scripts/seed.sh`): v1 registered at 1789492 (`a8KtLc7t1fvw8oNwCCbwrdM+m4Psdr3KkUU911j/O14=`),
S1–S6 added at 1789493–1789498.

Demo, played on chain with the deploy key in both roles:

| Step | Height | Tx hash | Result |
|---|---|---|---|
| 1 v1 `Quest q1` | 1789504 | `9wVlqSBhmJPEt2twS+E93DkT1Y/IFbd0qVaW10mYZOE=` | ok |
| 2 `Run` v1, double claim | 1789505 | `zRG3Wmdkm8DFqFgeDeMnnl2qA2ogAfHB5fMIz5yzSEI=` | finding, VIOLATION_CONFIRMED |
| 3 `RunSuite` v1 | 1789506 | `eeYMMyQxhPe5fISQept12+jJADCxgAe0Z6++1MdpdIw=` | violations recorded |
| 4 vault `Enroll` v1 | 1789507 | `xGxoh/nZAQNub//83H9huYhqglbJ2MyPX6jQr0O7vLw=` | refused: `NOT_VERIFIED: VIOLATION_CONFIRMED` |
| 5 v2 `RegisterWithStiles` | 1789510 | `CYZgOPx+I8JIZcnQztpWuxFQ9600LG0LVK64dsyk7Bw=` | ok |
| 5a `ConfirmSuccessor` v1 → v2 | 1789513 | `ftCn1vMbI3hw0+kq3YwiCmnjyMd+MG+pOsmRGdjrlC8=` | v1 SUPERSEDED |
| 6 `RunSuite` v2 | 1789516 | `g9nKGXM305m3CisosPvo0MgEwuO/whsaPqoMmmScutE=` | v2 VERIFIED |
| 7 vault `Enroll` v2 | 1789519 | `6H/mQzgOt5ZyymmCNcM4gA5qilzjhiM2+uP6pQqgx08=` | ok |
| 5b `ProposeRules` v2 | 1789520 | `oDKmewRIsGrVhCI4Y7WfcWopl6XNWA9j/uGhls+7ADY=` | v2 OUTDATED once active (~60 s) |
| 6b `RunSuite` v2, new rules | 1789637 | `AM7asOy+RJgah3Vf/oscI8qg22HxJFcT6wk5LBplsqE=` | v2 VERIFIED |

Onyx's public RPC answers from more than one node, and a node can trail by a few minutes:
right after a deploy a read may say "package not found", and gnokey's pre-broadcast
simulation can fail ("unknown address", "unexpected node"). Nothing is sent in that case;
wait and re-run (both scripts skip what is already on chain).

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
`NEXT_PUBLIC_GNO_RPC`, `NEXT_PUBLIC_GNOWEB`) and `NEXT_PUBLIC_STILES` is
`gno.land/r/g163mvadwwuelhs7ygjxzedlkcyyc8le5mv0h2yv/stiles`. The values are baked in at build time, so a
change needs a redeploy. Branch (preview) deploys are off: only `main` deploys.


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
sent from the web app pays 0.15 GNOT (150M gas wanted), a ConfirmSuccessor 1 GNOT and a
RunSuite 2 GNOT (2B gas wanted, enough for the worst case below).
A Run grows from about 21M to 26M gas after 300 runs on the same realm (the dedupe index is
an AVL tree). The cap-limited worst case, ten 32-step scenarios in one RunSuite, is about
870M gas ([SECURITY.md](SECURITY.md)).
