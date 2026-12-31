# Enforce the inline-style budget with a ratcheted ESLint rule (2026-12-30)

The inline-style budget (max 4 properties, dynamic values only) is enforced by a custom ESLint rule in its own config, ratcheted per file at 168 existing objects in 60 files (#106). The rule counts the forms React Native code actually uses - the array form, ternaries, `&&`, spreads, and the style props that are not called `style` - so the baseline is the honest debt rather than only the bare `style={{ }}` literal.
