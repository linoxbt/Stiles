# Demo runbook (3:00 video)

The story: **a tavern makes five promises; we try to break them; the chain keeps score.**
Ten transactions are signed live. Every verdict on screen comes with its transaction hash.
`scripts/e2e.sh` plays exactly this sequence on a local node and checks every verdict, so
rehearse with it first.

Paths below use the placeholder namespace; replace `stilesdev` with the deployed one.
`ST=gno.land/r/stilesdev/stiles`, `V1=…/tavernpoints/v1`, `V2=…/tavernpoints/v2`,
`VAULT=…/tavernvault`.

## Before recording

- [ ] Packages deployed (`scripts/deploy.sh`), v1 registered and S1–S6 added (`scripts/seed.sh`). Say so in the first ten seconds.
- [ ] v2 deployed but **not** registered. Its `minDelay` is 25 blocks; Onyx blocks take about 3.8 s, so activation comes about 95 s after the proposal. Propose right after registering v2 (about 2:05) and cut the wait with an on-screen "25 blocks later" label; the flip itself is shown live. Never fake the flip.
- [ ] Wallets funded: admin (deployer), judge-demo, attacker.
- [ ] Web app open on `/r/<V1>`; gnoweb open in a second tab as the fallback.
- [ ] Terminal ready with the gnokey commands below (the fallback for every step).

## Shot list

| Time | On screen | Voice-over | Tx |
|---|---|---|---|
| 0:00–0:15 | Home, then the v1 page: **UNTESTED**, the promises table | "This is a rewards realm on Gno. It publishes its rules and its promises. Let's test whether it keeps them." | — |
| 0:15–0:35 | Rules in plain words; Promises: "Nobody holds more credits than points they earned" | "The rules are data on-chain, and changes need public notice." | — |
| 0:35–0:50 | judge-demo calls `Quest("q1")` on v1; 50 points, tagged rules v1 | "A normal action works as promised." | 1 |
| 0:50–1:15 | Tests → double-claim → **Simulate (free)**: step 3 red INV-4, step 4 red INV-2. Then **Run on-chain** → receipt | "Simulating is free. Now we make the chain itself run the attack, inside a transaction." | 2 |
| 1:15–1:35 | Run page: trace, evidence hash "matches". Paste the reproduce command into the terminal; same trace | "This isn't a report someone uploaded. Anyone can replay it for free and get the same answer." | — |
| 1:35–1:50 | **Run the suite**: FAIL 2/6; replay breaks RULES-REPRODUCE. Findings: three rows | "Three promises broken: two about money, one about the rules themselves." | 3 |
| 1:50–2:05 | Tavern Vault `Enroll(V1)`: refused, `NOT_VERIFIED: VIOLATION_CONFIRMED` (with tx hash) | "Another realm checks Stiles before trusting v1, and says no." | 4 |
| 2:05–2:30 | v2 source diff: claims always recorded (bug A), scoring through the shared rules evaluator, which enforces unique quest nonces (bug B). Admin registers v2, confirms the link; v1 shows SUPERSEDED. RunSuite(v2): PASS 6/6, **VERIFIED** with its scope sentence | "The fix is a new version. Same tests, and the attacks no longer reproduce." | 5, 5a, 6 |
| (inset ~2:05) | Admin proposes rules v2 (quest 50 → 40) right after registering v2 | — | 5b |
| 2:30–2:45 | v2 Rules: pending diff and countdown; "25 blocks later"; status flips to **OUTDATED** with no transaction | "Even a fair rule change waits in public, and verification goes out of date until it's re-run." | — |
| 2:45–2:55 | RunSuite(v2) again: VERIFIED. Vault `Enroll(V2)`: accepted | "Same check, now it says yes." | 6b, 7 |
| 2:55–3:00 | Timeline: "recomputed in your browser: hashes and links correct" | "Stiles: realms say what they promise, anyone can try to break it, and the chain keeps the record." | — |

## The transactions (gnokey fallback)

Common flags: `-gas-wanted 100000000 -gas-fee 100000ugnot -broadcast -chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443`. `Run` needs `-gas-wanted 150000000 -gas-fee 150000ugnot`; `ConfirmSuccessor` needs `-gas-wanted 1000000000 -gas-fee 1000000ugnot` and `RunSuite` `-gas-wanted 2000000000 -gas-fee 2000000ugnot`. (`RunSuite`'s 2B is the worst case; the fee is charged on gas wanted, and 6 scenarios use about 70M, so `-gas-wanted 200000000 -gas-fee 200000ugnot` is enough for the demo suite. Each suite run also locks about 2 GNOT of storage deposit.) Use two keys, as the table says: the judge is not the admin, so the video shows that anyone can test a realm.

| Tx | Signer | Call |
|---|---|---|
| 1 | judge | `-pkgpath $V1 -func Quest -args q1` |
| 2 | judge | `-pkgpath $ST -func Run -args $V1 -args 'attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100'` |
| 3 | judge | `-pkgpath $ST -func RunSuite -args $V1` |
| 4 | judge | `-pkgpath $VAULT -func Enroll -args $V1 -simulate skip` (skipping simulation is what gets the refusal a hash; Adena may refuse to sign a failing call, so use the terminal here) |
| 5 | admin | `-pkgpath $V2 -func RegisterWithStiles` |
| 5a | admin | `-pkgpath $ST -func ConfirmSuccessor -args $V1 -args $V2` |
| 5b | admin | `-pkgpath $ST -func ProposeRules -args $V2 -args 'checkin=10/cd100; quest=40/unique; cap=1000'` |
| 6 | judge | `-pkgpath $ST -func RunSuite -args $V2` |
| 6b | judge | `-pkgpath $ST -func RunSuite -args $V2` (after activation) |
| 7 | judge | `-pkgpath $VAULT -func Enroll -args $V2` |
| 8 | judge | `-pkgpath $ST -func RecordLiveAudit -args $V1` (saves the live audit as a record; optional) |

Free checks between steps: `gnokey query vm/qeval -remote https://rpc.onyx.testnets.gno.land:443 -data "$ST.StatusOf(\`$V1\`)"`.

## Never fake

Any trace, verdict or status (all read live from the chain); the vault's refusal and acceptance;
the activation flip. If something fails live, show the gnoweb page for the same run ID: the
evidence is identical.

## Terms on screen

Say "test adapter" for harness, and "code v1/v2" vs "rules v1/v2" for the two version axes.
Leave Tier B out of the demo.
