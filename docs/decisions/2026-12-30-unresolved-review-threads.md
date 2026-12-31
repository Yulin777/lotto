# CI fails a PR with an unresolved review thread (2026-12-30)

CI fails a pull request while any line-level review thread on its diff is unresolved; general PR comments have no resolved state so they are not counted. Resolving a thread fires no workflow event, so the check re-runs on the next push or when re-run by hand. Rulesets and branch protection are not enforced on this private repository (personal Free account), so the check reports without blocking the merge button.
