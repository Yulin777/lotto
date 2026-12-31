# Gates that fail closed need their baselines kept honest (2026-12-31)

Two gates were red on main after today's merges, and both were bookkeeping rather than code:

- `check:filesize` fails when a baselined file shrinks and the entry is not lowered (#176 made it fail closed). #169 shrank `app/modal/guruPick.tsx` to 389 lines without updating the entry, so every PR after it started from a red gate. The entry now records 389.
- `check:lint` counts problems per file and rule, so two new specs that require a CommonJS module added problems to files with no baseline row. They now carry the same file-top `no-require-imports` disable that `sqlTestDb.spec.ts` uses, and the ratchet is back within its 115-problem baseline.

`react` and `react-dom` go back to exact `19.3.0`: Expo SDK 58 pins that version, and `npx expo install --check` rejects anything else, so a caret there would let a patch bump in through a lockfile refresh.
