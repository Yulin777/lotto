#!/bin/bash
# Local replica of .github/workflows/ci.yml for one PR branch, in resumable chunks.
# usage: ci_step.sh <branch> <pr_title> <group>
#   groups: setup | fast | jest | deno | export | e2e
BR="$1"; TITLE="$2"; GROUP="$3"
cd /tmp/lotto3 || exit 1
mkdir -p /tmp/ci
KEY="${BR//\//_}"
LOG="/tmp/ci/${KEY}.log"
RES="/tmp/ci/${KEY}.result"
: >> "$LOG"; : >> "$RES"
say(){ echo "=== $* ===" >> "$LOG"; }
res(){ echo "$1 $2" >> "$RES"; }
step(){ local name="$1"; shift; say "$name"; if "$@" >> "$LOG" 2>&1; then res "$name" OK; else res "$name" FAIL; fi; }

if [ "$GROUP" = setup ]; then
  : > "$LOG"; : > "$RES"
  say "checkout $BR"
  git checkout -q -B "$BR" "origin/$BR" >> "$LOG" 2>&1 || { res checkout FAIL; exit 2; }
  git reset -q --hard "origin/$BR" >> "$LOG" 2>&1
  if ! git merge --no-edit origin/main >> "$LOG" 2>&1; then
    if [ -n "$(git ls-files -u)" ]; then res merge CONFLICT; git merge --abort >> "$LOG" 2>&1; exit 3; fi
  fi
  res merge OK
  BASE=$(git merge-base origin/main HEAD); HEAD=$(git rev-parse HEAD)
  echo "head=$HEAD" >> "$RES"; echo "base=$BASE" >> "$RES"
  say "head $HEAD base $BASE"
  exit 0
fi

BASE=$(grep '^base=' "$RES" | cut -d= -f2)
HEAD=$(grep '^head=' "$RES" | cut -d= -f2)

case "$GROUP" in
  fast)
    step requireTests env BASE_SHA="$BASE" HEAD_SHA="$HEAD" node scripts/ci/requireTests.cjs
    step changelog env PR_TITLE="$TITLE" node scripts/ci/checkChangelog.cjs
    step typecheck npm run typecheck
    step lint npm run lint
    ;;
  jest)
    step jest npx jest --ci --forceExit
    ;;
  deno)
    say "deno check"; DENO_OK=1
    if [ -x "$HOME/.deno/bin/deno" ]; then
      for f in supabase/functions/*/index.ts; do echo "check $f" >> "$LOG"; "$HOME/.deno/bin/deno" check --quiet "$f" >> "$LOG" 2>&1 || DENO_OK=0; done
    else DENO_OK=0; echo "deno missing" >> "$LOG"; fi
    if [ "$DENO_OK" = 1 ]; then res deno OK; else res deno FAIL; fi
    ;;
  export)
    say "export web"
    if EXPO_PUBLIC_SUPABASE_URL="https://placeholder.supabase.co" EXPO_PUBLIC_SUPABASE_ANON_KEY="placeholder-anon-key" npx expo export --platform web --output-dir dist >> "$LOG" 2>&1; then res export OK; else res export FAIL; fi
    step csp node scripts/injectWebCsp.mjs
    ;;
  e2e)
    say "playwright"
    if npx playwright test >> "$LOG" 2>&1; then res playwright OK; else res playwright FAIL; fi
    ;;
esac
exit 0
