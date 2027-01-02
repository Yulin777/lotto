# The primary button has one owner, and a gate that says so (2027-01-02, #322)

The design system already had `Button`. Two screens did not use it: `app/auth/callback.tsx`
and `components/errorBoundary.tsx` each carried the same hand-rolled `ThemedPressable`
with an inline `backgroundColor: colors.primary`, a hard-coded radius and padding, and a
15/600 label. The inline-style budget allowed it, because four properties is inside the
budget, and a copied button is exactly what the budget and the design system exist to
prevent.

Both sites render the DS `Button` now. Nothing in the design system was added: the
component was there and the copies ignored it. What the DS owns is the fill, the radius,
the padding, the label tone and the 44pt target, so a restyle reaches every primary action
at once.

The gate that should have caught the copy did not exist, so this adds one:
`scripts/ci/checkButtonCopies.cjs` reports a pressable with an inline fill taken from the
theme's `primary` — the copy — and ignores a filled `View` (the inline-style budget's
business), a different token, and a `styles.x` reference the scan cannot resolve.

It is a ratchet, the same shape as the inline-style budget (#106): the ten files that still
carry a hand-rolled primary button are listed in `scripts/ci/buttonCopyBaseline.json`, a
new copy fails the build, and a screen that migrates must lower its entry in the same PR.
That keeps the debt visible instead of blocking ten migrations behind one finding, and it
means the next copy fails rather than shipping.

Enforcement runs through `scripts/ci/checkButtonCopies.spec.ts`, the way the DS-usage
ratchet is enforced, because the workflow has no step of its own for it and the token in
use cannot edit workflows. `npm run lint:buttons` runs the same check directly.
