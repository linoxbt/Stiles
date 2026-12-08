# stiles-web

A reader and signer over the same on-chain reads as the Stiles Render pages.
Every number on screen comes from a free `vm/qeval` query; gnoweb shows the same
records without this app.

| Route | What |
|---|---|
| `/` | Registered realms and their status; check any path |
| `/r/<realm path>` | Status with its scope sentence, rules in plain words with pending diff, promises, suite results, a scenario composer (Simulate free, then Run on-chain), findings, runs, the live audit, the timeline with its hash chain recomputed in the browser |
| `/runs/<id>` | One run: trace table (first failing step pinned), evidence hash recomputed in the browser, a reproduce command |
| `/verify?path=` | What `IsVerified` / `StatusOf` return, with a snippet to gate a realm |
| `/docs` | Integration guide: consuming a verdict, the reads, statuses, the engine/harness contract |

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
