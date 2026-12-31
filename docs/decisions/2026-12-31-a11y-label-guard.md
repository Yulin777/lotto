# A source-level guard for accessibility labels (#92)

The screens are too stateful to render in a unit test (auth, queries, navigation), so the labels were only checked by hand, which meant they drifted. `scripts/ci/checkA11yLabels.cjs` reads `app/`, `features/` and `components/` and fails on a `Pressable`, `ThemedPressable`, `TextInput` or `Switch` whose opening tag carries no `accessibilityLabel`, `aria-label`, `aria-hidden`, `accessible={false}` or `importantForAccessibility`.

A backdrop that only dismisses a sheet is decorative and says so with `accessible={false}`; a real control gets a label, taken from its visible text where there is one. `npm run check:a11y` runs it, and the checks job runs that.
