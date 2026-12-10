#!/usr/bin/env bash
# Starts a local chain (gnodev) with every Stiles package on 127.0.0.1:26657
# (gnoweb on :8888). In another terminal, seed it and run the web app:
#
#   KEYS_HOME=<keybase with test1> PASSWORD_STDIN=1 NS=stilesdev KEY=test1 REMOTE=127.0.0.1:26657 CHAINID=dev GO=1 ./scripts/seed.sh
#   (cd apps/web && cp .env.example .env.local && npm install && npm run dev)
#
# test1 is gnodev's default deploy key (so it is also the Tavern Points admin);
# import it with: gnokey add test1 --recover (mnemonic in gno's integration docs).
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
GNO_SRC="${GNO_SRC:-$here/../tools/gno}"
export GNOROOT="$GNO_SRC" GOTOOLCHAIN=auto
command -v gnodev >/dev/null || export PATH="$(go env GOPATH)/bin:$PATH"
cd "$here/gno"
exec gnodev local -no-watch -empty-blocks -empty-blocks-interval 1 \
  ./p/stiles/rules ./p/stiles/spec ./r/stiles \
  ./p/tavernpoints/v1 ./p/tavernpoints/v1/harness ./r/tavernpoints/v1 \
  ./p/tavernpoints/v2 ./p/tavernpoints/v2/harness ./r/tavernpoints/v2 \
  ./r/tavernvault
