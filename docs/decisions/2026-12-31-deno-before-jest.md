# CI installs Deno before Jest (2026-12-31)

The checks job ran Jest before `setup-deno`, so a unit test that shelled out to Deno would have downloaded an unpinned copy mid-run. Deno is now installed before typecheck, lint and Jest, and the edge-function check keeps running after them on the installed binary (#127). The local `check:edge` script still falls back to `npx --yes deno@2` for a developer without Deno.
