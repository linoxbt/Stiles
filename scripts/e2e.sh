#!/usr/bin/env bash
# Plays the whole demo on an in-memory gno.land node (T-E2E-1/2, local):
# deploys every package with addpkg, then runs the demo transactions.
#   GNO_SRC: a gno checkout (default ../tools/gno next to this repo).
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
GNO_SRC="${GNO_SRC:-$here/../tools/gno}"
export GOTOOLCHAIN=auto
dst="$GNO_SRC/gno.land/pkg/integration/zz_stiles_e2e_test.go"
cp "$here/e2e/stiles_e2e_test.go" "$dst"
trap 'rm -f "$dst"' EXIT # leave the gno checkout as we found it
cd "$GNO_SRC/gno.land/pkg/integration"
STILES_ROOT="$here" go test -run TestStilesE2E -count=1 -v . "$@"
