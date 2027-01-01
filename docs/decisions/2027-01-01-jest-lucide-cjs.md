# Jest resolves lucide-react-native through its CJS build (#268)

`lucide-react-native` 1.96 keeps a dual build but points the `react-native`
export condition at `dist/esm/lucide-react-native.mjs`, and jest-expo
resolves that condition. The file is ESM, and jest-expo's transform only
covers `.js`/`.ts`/`.tsx`/`.jsx` (`\.[jt]sx?$`), so it never reaches
babel and every suite that imports an icon dies with "Must use import to
load ES Module". That was 40 of 218 suites on the bump PR - a failure a
type-check cannot see, because the type exports resolve fine.

## Decision

`package.json` maps the package to its published CJS entry for tests:

```json
"^lucide-react-native$": "<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js"
```

The mapping is exact (`^...$`), so it cannot capture subpaths by accident,
and nothing else about resolution changes.

## Why this and not transforming the ESM

The alternative was adding `lucide-react-native` to
`transformIgnorePatterns` and widening the transform to `.mjs`. That would
run babel over a module that re-exports several thousand icons in every
suite that touches an icon, and it would put the test path on a different
build than the one Metro uses. The CJS build is a supported entry point -
it is what `require` and Node consumers get - and the exports are the same
set, which is also how the icon-name audit for this bump was checked.

Metro still bundles the `react-native` condition, so the app itself ships
the ESM build. The rendering proof for that path is the Playwright web
export, which now runs on Dependabot pull requests too (#58).
