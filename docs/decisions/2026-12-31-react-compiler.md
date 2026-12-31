# React Compiler is enabled (2026-12-31)

`app.json` turns on `expo.experiments.reactCompiler`. The compiler was verified on this codebase before switching it on (react-compiler-healthcheck compiled 78 of 78 components, found no StrictMode conflict and no incompatible libraries), and Expo wires the Babel plugin from this flag (#95). `scripts/ci/reactCompiler.spec.ts` keeps the flag and the installed plugin honest.
