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
| `/r/<realm path>/-/admin` | Admin actions: propose or cancel rules, add a scenario, confirm a successor |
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

The visual language is adapted from the "Cyber Security" template on the Framer marketplace,
chosen because its subject is Stiles' own: a sweep that finds problems and pins each one as a
callout with its severity, a score card, a live findings table, a coverage list, and a dark
"one incident, two endings" timeline. Here the callouts are a realm's real promises (kept or
broken by the latest run), the score is promises kept, and the table is the latest on-chain
runs. Type is Schibsted Grotesk for headings, Hanken Grotesk for text and IBM Plex Mono for
labels, on warm paper with a signal red and a verified green. Only the design language is
reused: no template code, text or assets. Light and dark themes.

The landing page (`app/(home)/page.tsx`, with its own loading screen) is the only page with the footer, and it has no app
navigation, only an "Open the app" button. Every other page lives in the `app/(app)` route
group, whose layout adds the app header and a sidebar on the right: a fixed column on wide
screens, and a panel that slides in from the right edge, from the menu button, on narrow ones.

## How it reads and signs

Pages read the chain on the server with `vm/qeval` (`lib/gno.ts`). The public Onyx RPC often hangs
under load, and one of its nodes can lag and call a published package "not found", so each read is
hedged: a new attempt starts every 0.7 s while earlier ones wait (4 s each, up to 8), and the first
real answer wins. Answers are kept in Next's data cache, which on Vercel is shared by all server
instances: fresh for 20 s, then served at once while a refresh runs in the background. If the RPC is
down, the last answers it gave keep being served, so pages that were read before still load. A realm page loads its sections independently, so one failed
read shows an error in that section, not a blank page. Chain errors are turned into plain
sentences (`lib/errors.ts`). Realm paths and run and finding ids are checked before any query
(`lib/ids.ts`); malformed ones get a 404 from `middleware.ts`.

Two API routes, both rate-limited per client: `POST /api/simulate` (the free preview behind
"Simulate") and `GET /api/records?path=` (every record of a realm as JSON).

Signing goes through Adena (`DoContract` with a `/vm.m_call` message). Gas is set per call
(`Run` 150M, `RunSuite` and `ConfirmSuccessor` 1B, others 100M) and the fee is computed at
Onyx's minimum gas price. Every action also shows the equivalent `gnokey` command.

## Run locally

```sh
../../scripts/dev-chain.sh            # local chain with every package
# seed it (see the script header), then:
cp .env.example .env.local
npm install
npm run dev                           # http://localhost:3000
```

## Tests

- `npm test`: trace parsing, qeval decoding, hashing (golden hashes from the chain), error
  wording, and the StatusBanner and TraceTable components (T-F-1).
- `npm run typecheck`, `npm run build`.
- `npm run test:e2e` (T-W-1): the signing flow in a real browser against a running app
  (`BASE`, default `http://localhost:3100`) and a seeded local chain. Adena is replaced by a
  stand-in that answers like it and passes the app's transaction to `gnokey`, which signs it
  with a local test key (`KEYS_HOME`) and broadcasts it, so the chain checks the message, gas
  and fee. The wallet's own popup is not exercised; check that once by hand with Adena.
  It uses the machine's Playwright and Chromium (not a project dependency, so `npm ci` stays
  small); install them with `npm i -g playwright && npx playwright install chromium` if missing.

## Deploy (Vercel)

The Vercel project `stiles` (workspace `linoxbt1`) builds this directory (root directory
`apps/web`, Node 22) from `main` on every push. Set `NEXT_PUBLIC_CHAIN_ID`, `NEXT_PUBLIC_GNO_RPC`,
`NEXT_PUBLIC_GNOWEB` and `NEXT_PUBLIC_STILES` for the target chain (see `.env.example`). A
production build refuses to run without the chain id, RPC and Stiles path (set
`STILES_ALLOW_DEV_DEFAULTS=1` only for a local build), and the values are baked in at build
time. Production responses carry a Content-Security-Policy and the usual security headers
(`next.config.mjs`).
