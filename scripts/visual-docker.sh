#!/usr/bin/env bash
# Runs the Playwright suite inside the official Playwright image, the same
# environment CI uses, so screenshot baselines match. Pass --update-snapshots to
# regenerate baselines.
set -euo pipefail
cd "$(dirname "$0")/.."
IMAGE="mcr.microsoft.com/playwright:v1.66.1-noble"
DOCKER="docker"
if ! docker info >/dev/null 2>&1; then DOCKER="sudo docker"; fi
npx expo export --platform web --output-dir dist
$DOCKER run --rm --network host -v "$PWD":/work -w /work -e CI=1 "$IMAGE" npx playwright test "$@"
