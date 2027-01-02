import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..', '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
};
const bundled = JSON.parse(
  readFileSync(join(root, 'node_modules', 'expo', 'bundledNativeModules.json'), 'utf8'),
) as Record<string, string>;
const dependabot = readFileSync(join(root, '.github', 'dependabot.yml'), 'utf8');

/**
 * #308/#309: Dependabot proposed bumps the repo cannot take (webview 14->17 against the
 * SDK 58 pin; eslint 10 / typescript 7 against lint-layer peers) because the ignore list
 * in dependabot.yml had gaps its own comments claimed did not exist. This spec pins the
 * invariant so the next gap fails Jest instead of arriving as a red PR.
 *
 * Scope matters, not just names (#311 review): a bundled entry scoped to majors only
 * re-allows the one-minor-ahead-of-SDK break, and an entry filed under the
 * github-actions ecosystem ignores nothing in npm. So bundled packages must appear in
 * the npm block with no update-types/versions scoping at all.
 */
describe('dependabot ignores cover the pins (#308, #309)', () => {
  const npmBlock = dependabot.split(/package-ecosystem: github-actions/)[0];
  const entries = [
    ...npmBlock.matchAll(
      /^\s*- dependency-name: "?([^"\n]+?)"?\s*\n((?:\s+(?:update-types|versions):.*\n)?)/gm,
    ),
  ].map((m) => ({ name: m[1], scoped: m[2].trim().length > 0 }));
  const unscoped = new Set(entries.filter((e) => !e.scoped).map((e) => e.name));

  it('ignores every SDK-bundled dependency, unscoped, in the npm block', () => {
    const all = { ...pkg.dependencies, ...pkg.devDependencies };
    const missing = Object.keys(all).filter((name) => name in bundled && !unscoped.has(name));
    expect(missing).toEqual([]);
  });

  it('keeps eslint majors and typescript >=6.1 out until lint upstreams support them', () => {
    expect(npmBlock).toMatch(
      /- dependency-name: eslint\s*\n\s*update-types: \["version-update:semver-major"\]/,
    );
    expect(npmBlock).toMatch(/- dependency-name: typescript\s*\n\s*versions: \[">=6\.1\.0"\]/);
  });
});
