#!/bin/bash
# Stops private data from reaching git. Checks everything staged or committed, not just what changed.
# Prints only file names and line numbers, so a secret isn't repeated in the terminal.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)" || exit 1
# With an argument, checks that commit; otherwise checks what's staged.
rev="${1:-}"
found=0

report() {
  [ -z "$2" ] && return
  found=1
  echo "Blocked: $1" >&2
  echo "$2" | sort -u | sed 's/^/  /' >&2
}

if [ -n "$rev" ]; then names=$(git ls-tree -r --name-only "$rev"); else names=$(git ls-files --cached); fi
report "this kind of file is never committed" "$(echo "$names" | grep -iE \
  '(^|/)(\.env[^/]*|\.private-terms|id_(rsa|ed25519|ecdsa)[^/]*|credentials[^/]*)$|\.(pdf|png|jpe?g|webp|heic|tiff?|docx?|xlsx?|csv|pem|key|p12|pfx|dump|sqlite3?|db|gz|zip)$|^(design|uploads|backups|postgres)/')"

# Lists file:line for each match, without the matching text.
search() {
  local out status
  if [ -n "$rev" ]; then
    out=$(git grep -nIi "$@" "$rev" -- . ':!package-lock.json')
  else
    out=$(git grep --cached -nIi "$@" -- . ':!package-lock.json')
  fi
  status=$?
  if [ "$status" -gt 1 ]; then
    echo "The private data check itself failed, so nothing was allowed through." >&2
    exit 1
  fi
  [ -n "$rev" ] && out=$(echo "$out" | sed "s/^$rev://")
  echo "$out" | sed -nE 's/^([^:]+:[0-9]+):.*/\1/p'
}

result=$(search -E 'sk-ant-[a-z0-9]|gh[pousr]_[a-z0-9]{20}|github_pat_[a-z0-9]|AKIA[0-9A-Z]{16}|xox[abprs]-|AIza[0-9a-z_-]{30}|BEGIN [A-Z ]*PRIVATE KEY|eyJ[a-z0-9_-]{15,}\.eyJ') || exit 1
report "looks like a key or token" "$result"
result=$(search -E '(password|passwd|secret|api_?key|auth_?token)["'"'"']?[[:space:]]*[:=][[:space:]]*["'"'"'][^"'"'"' ]{6,}|[a-z]+://[^/ :@]+:[^/ @]+@') || exit 1
report "looks like a password" "$result"
result=$(search -E '[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|org|net|edu|gov|io|co|us)([^a-z]|$)') || exit 1
report "email address" "$result"
result=$(search -E '(^|[^0-9.-])(\([0-9]{3}\) ?|[0-9]{3}[-.])[0-9]{3}[-. ][0-9]{4}([^0-9-]|$)') || exit 1
report "phone number" "$result"

terms=".private-terms"
if [ -s "$terms" ]; then
  result=$(search -F -f "$terms") || exit 1
  report "a word from your private list" "$result"
fi

if [ "$found" -ne 0 ]; then
  echo "Nothing was committed or uploaded. Remove these, then try again." >&2
  exit 1
fi
