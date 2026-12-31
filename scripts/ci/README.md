# scripts/ci

Checks that run in GitHub Actions.

| Script | Workflow | What it does |
|---|---|---|
| `requireTests.cjs` | `ci.yml` | Fails a push when source under `app/`, `features/`, `lib/`, `components/` or `supabase/` changed without a test, unless a commit message carries `[no-test] <reason>`. |
| `checkDrawFreshness.cjs` | `draw-freshness.yml` | Fails when the latest stored draw is older than the most recent scheduled draw. |
| `checkUnresolvedComments.cjs` | `unresolved-comments.yml` | Fails a pull request while any line-level review thread on its diff is unresolved. |

## Unresolved review threads

`checkUnresolvedComments.cjs` counts review threads and their resolved state only. General PR comments have no resolved state, so they never count. An outdated thread keeps counting until someone resolves it.

It runs on `pull_request`, `pull_request_review` and `pull_request_review_comment`. Resolving a thread fires no workflow event, so after resolving the last one, push or re-run the check from the Actions tab.

A red check only blocks merging where the branch requires that status check. This repository is private on a personal Free account, where branch protection and rulesets are not enforced, so today the check reports without gating. See `docs/decisions.md`.

Run it locally with a token that can read the pull request:

```bash
GITHUB_TOKEN=$(gh auth token) GITHUB_REPOSITORY=Yulin777/lotto PR_NUMBER=42 node scripts/ci/checkUnresolvedComments.cjs
```
