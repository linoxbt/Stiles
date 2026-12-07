#!/usr/bin/env bash
# Seeds the demo (said on screen): registers Tavern Points v1 and adds S1-S6.
# v2 is deployed but not registered: registering it, and the rule change,
# happen live in the video. Same variables as deploy.sh; dry run unless GO=1.
set -euo pipefail
: "${NS:?set NS to the deployment namespace}"
KEY="${KEY:-stiles-admin}"
REMOTE="${REMOTE:-https://rpc.onyx.testnets.gno.land:443}"
CHAINID="${CHAINID:-onyx-1}"
v1="gno.land/r/$NS/tavernpoints/v1"
st="gno.land/r/$NS/stiles"

run() {
  local cmd=(gnokey maketx call "$@" -gas-wanted 200000000 -gas-fee 10000000ugnot -broadcast
             -chainid "$CHAINID" -remote "$REMOTE" "$KEY")
  if [ -n "${KEYS_HOME:-}" ]; then cmd=("${cmd[@]:0:${#cmd[@]}-1}" -home "$KEYS_HOME" -insecure-password-stdin "$KEY"); fi
  if [ "${GO:-0}" = 1 ]; then echo "" | "${cmd[@]}"; else printf '%q ' "${cmd[@]}"; echo; fi
}

# Idempotent: skip what's already there. (Queries the chain only when GO=1.)
status=""
if [ "${GO:-0}" = 1 ]; then
  status="$(gnokey query vm/qeval -remote "$REMOTE" -data "$st.StatusOf(\`$v1\`)" 2>/dev/null || true)"
fi
if ! grep -q UNREGISTERED <<<"$status" && [ -n "$status" ]; then
  echo "# $v1 is already registered ($status); skipping registration"
else
  run -pkgpath "$v1" -func RegisterWithStiles
fi
while IFS='|' read -r class text; do
  run -pkgpath "$st" -func AddToSuite -args "$v1" -args "$text" -args "$class"
done <<'SUITE'
normal|alice checkin; wait 100; alice checkin; alice quest q1; alice claim 30
boundary|alice checkin; alice checkin
unauthorised|bob claim 10
boundary+malformed|alice quest q1; alice claim 51; alice claim abc
double-claim|attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100
replay|attacker quest q1; attacker quest q1
SUITE
[ "${GO:-0}" = 1 ] || echo "# dry run: set GO=1 to broadcast (AddToSuite fails harmlessly with ERR_IN_SUITE on a re-run)"
