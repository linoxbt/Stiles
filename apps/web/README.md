# stiles-web

A reader and signer over the same on-chain reads as the Stiles Render pages.
Every number on screen comes from a free `vm/qeval` query; gnoweb shows the same
records without this app.

Every view is its own page with its own URL; nothing is an anchor on a long page.

| Route | What |
|---|---|
| `/` | Landing: the latest finding, a live scenario, verdict and record events, links onward |
| `/realms` | Every registered realm with its status, recent runs and scope sentence |
| `/records` | The newest records across all realms (the integrity log) |
| `/r/<realm path>` | Realm overview: status with its scope sentence and flags, counts, recent runs, engine and harness |
| `/r/<realm path>/-/rules` | Rules in plain words, the pending diff with its block countdown, version history |
| `/r/<realm path>/-/promises` | The invariants checked after every step, by severity |
| `/r/<realm path>/-/tests` | Suite results, RunSuite, and the scenario composer (Simulate free, then Run on-chain) |
| `/r/<realm path>/-/findings` | Confirmed findings |
| `/r/<realm path>/-/runs` | Every run on the realm |
| `/r/<realm path>/-/audit` | The live audit: production actions replayed against the rules |
| `/r/<realm path>/-/timeline` | The hash-linked record timeline, its chain recomputed in the browser |
| `/r/<realm path>/-/integrate` | The snippet to gate on this realm from your own |
| `/runs/<id>` | One run: trace table (first failing step pinned), evidence hash recomputed in the browser, a reproduce command |
| `/verify?path=` | What `IsVerified` / `StatusOf` return, with a snippet to gate a realm |
| `/docs` | Docs overview, with `/docs/consume` (the check, the reads, statuses), `/docs/integrate` (engine/harness contract, rules text, scenarios) and `/docs/lifecycle` (rule changes, successors) |

The `/-/` segment separates a realm path, which contains slashes, from the page name.

## Brand

The mark is an S drawn as the stepped path over a stile, a step you have to climb to get
through, ending in an orange checkpoint block. It is one SVG path that uses the theme
colours (`components/Logo.tsx`), the favicon is `app/icon.svg`, and standalone files for
light and dark backgrounds are in `public/brand/`.

## Design

The visual language is adapted from the Patchnote docs/changelog/status template on the
Framer marketplace, chosen because its pieces map onto Stiles' own: a status banner
(the realm's status), uptime squares (one per recent run), a changelog (the hash-linked
record timeline), dark request/response/event panels (scenario, verdict, record events)
and a docs sidebar. It shares the spec's IBM Plex type and warm paper colour. Only the
design language is reused: no template code, text or assets. Light and dark themes.

Each page needs one query: `RealmsJSON()`, `SummaryJSON(path)` or `RunJSON(id)` on `r/stiles`.
Signing goes through Adena (`DoContract` with a `/vm.m_call` message; the call shape is an
assumption to re-check against the live extension), and every action also shows the
equivalent `gnokey` command.

## Run locally

```sh
../../scripts/dev-chain.sh            # local chain with every package
# seed it (see the script header), then:
cp .env.example .env.local
npm install
npm run dev                           # http://localhost:3000
```

`npm test` checks trace parsing, qeval decoding and hashing; `npm run typecheck`; `npm run build`.
For Onyx, set the `NEXT_PUBLIC_*` variables as in `.env.example` and deploy to Vercel.
