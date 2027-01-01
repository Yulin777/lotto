// Shared package-identity resolution for the DS gates (DS-9,
// #217): checkDsBoundary (lucide/peer bans) and checkDsUsage
// (raw RN Text in migrated screens) must judge a specifier the
// same way, so the one implementation lives here instead of a
// copy in each checker that can drift (review R2).
//
// A `node_modules/<pkg>` segment anywhere in a specifier
// (relative `../../node_modules/react-native`, alias
// `@/node_modules/...`) still imports <pkg>. The segment stack
// after the last `node_modules` is resolved like a path: `.`
// and empty segments are skipped, `..` pops the previous
// segment, so `node_modules/./lucide-react-native`,
// `node_modules//lucide-react-native` and
// `node_modules/foo/../lucide-react-native` all name the
// package, while `node_modules/lucide-react-native/../../lib`
// escapes above the package root and is NOT that package —
// it resolves to `../lib`, which the callers judge as the
// relative import it actually is. Specifiers without a
// `node_modules` segment are returned separator-normalized
// only: dot segments in a plain relative import are the
// callers' relative-escape rules to judge, not package
// identity.

/** The package specifier a module specifier names, resolving
 * any `node_modules/` path spelling to the package it reaches. */
function effectiveSpecifier(spec) {
  const normalized = spec.replace(/\\/g, '/');
  const segments = normalized.split('/');
  const idx = segments.lastIndexOf('node_modules');
  if (idx < 0) return normalized;
  const stack = [];
  let escaped = 0;
  for (const segment of segments.slice(idx + 1)) {
    if (segment === '' || segment === '.') continue;
    if (segment === '..') {
      if (stack.length > 0) stack.pop();
      else escaped += 1;
    } else {
      stack.push(segment);
    }
  }
  if (escaped > 0) return '../'.repeat(escaped) + stack.join('/');
  // `node_modules` with nothing after it names no package;
  // return the specifier as written so callers judge the
  // relative/alias form instead of an empty package name.
  return stack.length > 0 ? stack.join('/') : normalized;
}

module.exports = { effectiveSpecifier };
