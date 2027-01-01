# TypeScript 7 for tsc, TypeScript 6 for the lint layer (2027-01-02)

#286: `typescript@7.1.2` typechecks this repo with zero errors, but it cannot be the only
compiler. TypeScript 7 is the native build — the package ships per-platform binaries and a
`tsc` bin, with no JS compiler API — and typescript-eslint refuses it outright (8.79.0 peers
on `typescript >=4.8.4 <6.1.0`, and the plugin throws at import when it sees TS 7). CI gates
on `lint:ratchet`, so a plain bump cannot land.

## The split

- `typescript` stays at `~6.0.3`. It is what typescript-eslint resolves, and it sits at the
  top of the range its peer allows.
- `typescript-7` is an npm alias for `npm:typescript@~7.1.2`. The package name is different,
  so the two coexist with no peer conflict.
- `typecheck` and `typecheck:ds` run `node node_modules/typescript-7/bin/tsc ...` by path.

Nothing in the app, lib, features or scripts imports the TypeScript API directly, so the
only consumer of the 6.x copy is typescript-eslint.

## The `.bin/tsc` trap

Both packages publish a `tsc` bin, so npm links `node_modules/.bin/tsc` twice and the last
install wins — after adding the alias it resolves to 7.1.2. A gate that ran `.bin/tsc` would
typecheck with whichever compiler happened to be linked. `scripts/ci/dsStandaloneTsc.spec.ts`
did exactly that; it now names the TypeScript 7 binary, matching `typecheck:ds`, so the
standalone DS check tests the compiler CI uses. `scripts/ci/typescriptSplit.spec.ts` keeps
every other gate honest: it pins both versions, pins the two scripts to the explicit path,
and fails if any script or `package.json` command reaches for `.bin/tsc` again.

## Deleting the split

Drop the alias and the explicit paths when typescript-eslint supports TypeScript 7
(typescript-eslint#10940). Until then TypeScript moves only by hand: the alias is not an
SDK pin, but a Dependabot bump of `typescript` alone would put 7 in the lint layer's path.
