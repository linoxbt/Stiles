#!/usr/bin/env bash
# Seeds the demo (said on screen): registers Tavern Points v1 and adds S1-S6.
# v2 is deployed but not registered: registering it, and the rule change,
# happen live in the video. Safe to re-run: what's already there is skipped.
#   NS (required) and KEY, REMOTE, CHAINID, GO, KEYS_HOME, PASSWORD_STDIN:
#   see scripts/lib.sh. The key must be the one that deployed (the admin).
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
. "$here/scripts/lib.sh"
: "${NS:?set NS to the deployment namespace}"
v1="gno.land/r/$NS/tavernpoints/v1"
st="gno.land/r/$NS/stiles"

# Reads decide what to skip, so a failed read stops the script rather than
# resending a call that would panic (Onyx's RPC sometimes refuses; re-run it).
must_read() {
  local out; out="$(query vm/qeval "$1")"
  if [ -z "$out" ]; then echo "could not read $1 from $REMOTE; nothing sent, re-run" >&2; exit 1; fi
  printf '%s' "$out"
}
status=""
[ "${GO:-0}" = 1 ] && status="$(must_read "$st.StatusOf(\"$v1\")")"
if [ -n "$status" ] && ! grep -q UNREGISTERED <<<"$status"; then
  echo "# $v1 is already registered; skipping registration"
else
  tx 100000000 call -pkgpath "$v1" -func RegisterWithStiles
fi

suite=""
[ "${GO:-0}" = 1 ] && suite="$(must_read "$st.SuiteText(\"$v1\")")"
while IFS='|' read -r class text; do
  if [ -n "$suite" ] && grep -qF "$text" <<<"$suite"; then
    echo "# already in the suite: $text"
    continue
  fi
  tx 100000000 call -pkgpath "$st" -func AddToSuite -args "$v1" -args "$text" -args "$class"
done <<'SUITE'
normal|alice checkin; wait 100; alice checkin; alice quest q1; alice claim 30
boundary|alice checkin; alice checkin
unauthorised|bob claim 10
boundary+malformed|alice quest q1; alice claim 51; alice claim abc
double-claim|attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100
replay|attacker quest q1; attacker quest q1
SUITE
[ "${GO:-0}" = 1 ] || echo "# dry run: set GO=1 to broadcast"
