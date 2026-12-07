#!/usr/bin/env bash
# Builds a deployable copy of the Stiles packages under build/ with the real
# namespace, then adds them to a chain in dependency order.
#
#   NS       namespace replacing the placeholder "stilesdev" (required; on Onyx,
#            your address namespace, e.g. g1abc...xyz)
#   KEY      gnokey key name that signs (default: stiles-admin)
#   REMOTE   RPC (default: https://rpc.onyx.testnets.gno.land:443)
#   CHAINID  (default: onyx-1)
#   GO=1     actually broadcast; otherwise only print the commands (dry run)
#   KEYS_HOME  optional gnokey home with a passwordless key (local testing)
#
# The signing key becomes the admin of both Tavern Points realms.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
: "${NS:?set NS to the deployment namespace}"
KEY="${KEY:-stiles-admin}"
REMOTE="${REMOTE:-https://rpc.onyx.testnets.gno.land:443}"
CHAINID="${CHAINID:-onyx-1}"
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
  cmd=(gnokey maketx addpkg -pkgdir "$build/$dir" -pkgpath "$path" -gas-wanted 400000000
       -gas-fee 10000000ugnot -max-deposit 30000000ugnot -broadcast -chainid "$CHAINID" -remote "$REMOTE" "$KEY")
  if [ -n "${KEYS_HOME:-}" ]; then cmd=("${cmd[@]:0:${#cmd[@]}-1}" -home "$KEYS_HOME" -insecure-password-stdin "$KEY"); fi
  if [ "${GO:-0}" = 1 ]; then echo "" | "${cmd[@]}"; else printf '%q ' "${cmd[@]}"; echo; fi
done
[ "${GO:-0}" = 1 ] || echo "# dry run: set GO=1 to broadcast. Record paths and tx hashes in DEPLOYMENTS.md."
