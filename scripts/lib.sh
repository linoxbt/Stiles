# Shared by deploy.sh and seed.sh. Source it; it reads:
#   KEY        gnokey key name that signs (default: stiles-admin)
#   REMOTE     RPC (default: https://rpc.onyx.testnets.gno.land:443)
#   CHAINID    (default: onyx-1)
#   GO=1       actually broadcast; otherwise print the commands (dry run)
#   KEYS_HOME  optional gnokey home directory (default: gnokey's own)
#   PASSWORD_STDIN=1  read the key password from $KEY_PASSWORD instead of
#              prompting (CI and local test keys; empty password allowed)
KEY="${KEY:-stiles-admin}"
REMOTE="${REMOTE:-https://rpc.onyx.testnets.gno.land:443}"
CHAINID="${CHAINID:-onyx-1}"

# Onyx's minimum gas price is 1ugnot per 1,000 gas: pay exactly that.
fee_for() { echo "$(( ($1 + 999) / 1000 ))ugnot"; }

# tx <gas> <maketx args...>: signs and broadcasts one transaction, or prints it.
tx() {
  local gas="$1"; shift
  local cmd=(gnokey maketx "$@" -gas-wanted "$gas" -gas-fee "$(fee_for "$gas")" -broadcast
             -chainid "$CHAINID" -remote "$REMOTE")
  [ -n "${KEYS_HOME:-}" ] && cmd+=(-home "$KEYS_HOME")
  if [ "${PASSWORD_STDIN:-0}" = 1 ]; then cmd+=(-insecure-password-stdin); fi
  cmd+=("$KEY")
  if [ "${GO:-0}" != 1 ]; then printf '%q ' "${cmd[@]}"; echo; return 0; fi
  if [ "${PASSWORD_STDIN:-0}" = 1 ]; then
    printf '%s\n' "${KEY_PASSWORD:-}" | "${cmd[@]}"
  else
    "${cmd[@]}" # gnokey prompts for the password on the terminal
  fi
}

# query <path> <data>: a free read; prints the result, empty on any error.
# gnokey prints node errors ("--= Error =--") on stdout, and a missing package
# is such an error: it must never be mistaken for a real answer.
query() {
  local out
  out="$(gnokey query "$1" -remote "$REMOTE" -data "$2" 2>/dev/null)" || return 0
  grep -q -- '--= Error =--' <<<"$out" && return 0
  printf '%s' "$out"
}
