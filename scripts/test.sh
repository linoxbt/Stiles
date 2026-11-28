#!/usr/bin/env bash
# Format, lint and test every Stiles Gno package (the CI entry point).
#   GNO_SRC: a gno checkout (default ../tools/gno next to this repo).
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
GNO_SRC="${GNO_SRC:-$here/../tools/gno}"
export GNOROOT="$GNO_SRC" GOTOOLCHAIN=auto
command -v gno >/dev/null || export PATH="$(go env GOPATH)/bin:$PATH"
cd "$here/gno"

echo "== gno fmt"
if ! gno fmt -diff -q ./... >/dev/null 2>&1; then
  gno fmt -diff ./... || true; echo "run: (cd gno && gno fmt -w ./...)"; exit 1
fi

echo "== gno lint"
gno lint ./...

echo "== no banker, no coins (T-ST-10)"
if grep -rn --include='*.gno' -E '"chain/banker"|banker\.|NewBanker|OriginSend' . | grep -v '_test.gno'; then
  echo "Stiles code must never create a banker or touch coins"; exit 1
fi

echo "== gno test"
gno test ./... 2>&1 | grep -E '^(ok|FAIL|---)' 
