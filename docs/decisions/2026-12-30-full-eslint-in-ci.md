# Run the full ESLint config in CI as a ratchet (2026-12-30)

The full ESLint config runs in CI as a ratchet (`scripts/ci/lintBaseline.json`) instead of being a config nothing read; `npm run lint` stays the fast RTL gate (#86).
