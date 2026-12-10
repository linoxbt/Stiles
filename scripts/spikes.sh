#!/usr/bin/env bash
# Runs the Stiles Phase 0 spikes.
#   GNO_SRC: a gno checkout (default ../tools/gno next to this repo).
# 1) gno test on the spike packages (A1, A3, A5 in the GnoVM test runner)
# 2) the txtar scripts on an in-memory gno.land node (A1-A7)
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
GNO_SRC="${GNO_SRC:-$here/../tools/gno}"
export GNOROOT="$GNO_SRC" GOTOOLCHAIN=auto
command -v gno >/dev/null || export PATH="$(go env GOPATH)/bin:$PATH"

echo "== gno test (spikes)"
(cd "$here/spikes" && gno test -v ./... 2>&1 | grep -E '^(---|ok|FAIL)')

echo "== in-memory chain (spikes/chain/testdata)"
dst="$GNO_SRC/gno.land/pkg/integration/zz_stiles_spike_test.go"
cp "$here/spikes/chain/stiles_spike_test.go" "$dst"
trap 'rm -f "$dst"' EXIT # leave the gno checkout as we found it
(cd "$GNO_SRC/gno.land/pkg/integration" && STILES_SPIKES="$here/spikes" go test -run TestStilesSpikes -count=1 -v . "$@")
