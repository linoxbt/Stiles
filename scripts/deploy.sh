#!/usr/bin/env bash
# Builds a deployable copy of the Stiles packages under build/ with the real
# namespace, then adds them to a chain in dependency order. Safe to re-run
# after a partial deploy: a package already on chain is skipped. Published
# packages can't change, so changed code needs a new namespace.
#
#   NS       namespace replacing the placeholder "stilesdev" (required; on Onyx,
#            your address namespace, e.g. g1abc...xyz)
#   MAX_DEPOSIT  storage deposit cap per package (default 50000000ugnot)
#   and KEY, REMOTE, CHAINID, GO, KEYS_HOME, PASSWORD_STDIN: see scripts/lib.sh
#
# The signing key becomes the admin of both Tavern Points realms.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
. "$here/scripts/lib.sh"
: "${NS:?set NS to the deployment namespace}"
if ! [[ "$NS" =~ ^[a-z0-9_]{1,64}$ ]]; then
  echo "NS must be 1-64 of a-z, 0-9 and _ (a gno namespace), got: $NS" >&2; exit 1
fi
MAX_DEPOSIT="${MAX_DEPOSIT:-50000000ugnot}"
build="$here/build/$NS"

rm -rf "$build" && mkdir -p "$build"
(cd "$here/gno" && find . -type f \( -name '*.gno' -o -name 'gnomod.toml' \) \
  ! -name '*_test.gno' ! -path '*/filetests/*' ! -path './p/stiles/testharness/*' \
  -exec sh -c 'mkdir -p "$2/$(dirname "$1")" && sed "s#/stilesdev/#/$3/#g" "$1" > "$2/$1"' _ {} "$build" "$NS" \;)

order=(
  "p/stiles/rules            gno.land/p/$NS/stiles/rules"
  "p/stiles/spec             gno.land/p/$NS/stiles/spec"
  "r/stiles                  gno.land/r/$NS/stiles"
  "p/tavernpoints/v1         gno.land/p/$NS/tavernpoints/v1"
  "p/tavernpoints/v1/harness gno.land/p/$NS/tavernpoints/v1/harness"
  "r/tavernpoints/v1         gno.land/r/$NS/tavernpoints/v1"
  "p/tavernpoints/v2         gno.land/p/$NS/tavernpoints/v2"
  "p/tavernpoints/v2/harness gno.land/p/$NS/tavernpoints/v2/harness"
  "r/tavernpoints/v2         gno.land/r/$NS/tavernpoints/v2"
  "r/tavernvault             gno.land/r/$NS/tavernvault"
)
for entry in "${order[@]}"; do
  read -r dir path <<<"$entry"
  if [ "${GO:-0}" = 1 ] && query vm/qfile "$path" | grep -q 'gnomod.toml'; then
    echo "# $path is already on chain; skipping (not compared with this checkout: deploy changed code under a new NS)"
    continue
  fi
  tx 400000000 addpkg -pkgdir "$build/$dir" -pkgpath "$path" -max-deposit "$MAX_DEPOSIT"
done
[ "${GO:-0}" = 1 ] || echo "# dry run: set GO=1 to broadcast. Record paths and tx hashes in DEPLOYMENTS.md."
