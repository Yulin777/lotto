#!/bin/bash
# Local replica of .github/workflows/ci.yml for one PR branch.
# usage: ci_local.sh <branch> <pr_title>
BR="$1"; TITLE="$2"
cd /tmp/lotto3 || exit 1
mkdir -p /tmp/ci
LOG="/tmp/ci/${BR//\//_}.log"
RES="/tmp/ci/${BR//\//_}.result"
: > "$LOG"; : > "$RES"
say(){ echo "=== $* ===" >> "$LOG"; }
res(){ echo "$1 $2" >> "$RES"; }
step(){
  local name="$1"; shift
  say "$name"
  if "$@" >> "$LOG" 2>&1; then res "$name" OK; else res "$name" FAIL; fi
}

say "checkout $BR"
git checkout -q -B "$BR" "origin/$BR" >> "$LOG" 2>&1 || { res checkout FAIL; exit 2; }
git reset -q --hard "origin/$BR" >> "$LOG" 2>&1
say "merge origin/main"
if ! git merge --no-edit origin/main >> "$LOG" 2>&1; then
  if [ -n "$(git ls-files -u)" ]; then res merge CONFLICT; git merge --abort >> "$LOG" 2>&1; exit 3; fi
  res merge NONFF
fi
[ -f "$RES" ] && ! grep -q '^merge' "$RES" && res merge OK

BASE=$(git merge-base origin/main HEAD)
HEAD=$(git rev-parse HEAD)
say "head $HEAD base $BASE"
echo "head=$HEAD" >> "$RES"

step requireTests env BASE_SHA="$BASE" HEAD_SHA="$HEAD" node scripts/ci/requireTests.cjs
step changelog env PR_TITLE="$TITLE" node scripts/ci/checkChangelog.cjs
step typecheck npm run typecheck
step lint npm run lint
step jest npx jest --ci --forceExit
say "deno check"
DENO_OK=1
if [ -x "$HOME/.deno/bin/deno" ]; then
  for f in supabase/functions/*/index.ts; do
    echo "check $f" >> "$LOG"
    "$HOME/.deno/bin/deno" check --quiet "$f" >> "$LOG" 2>&1 || DENO_OK=0
  done
else
  DENO_OK=0
  echo "deno binary missing" >> "$LOG"
fi
if [ "$DENO_OK" = 1 ]; then res deno OK; else res deno FAIL; fi
say "export web"
if EXPO_PUBLIC_SUPABASE_URL="https://placeholder.supabase.co" EXPO_PUBLIC_SUPABASE_ANON_KEY="placeholder-anon-key" npx expo export --platform web --output-dir dist >> "$LOG" 2>&1; then res export OK; else res export FAIL; fi
step csp node scripts/injectWebCsp.mjs
say "playwright"
if npx playwright test >> "$LOG" 2>&1; then res playwright OK; else res playwright FAIL; fi
res done YES
