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
 */
describe('dependabot ignores cover the pins (#308, #309)', () => {
  const ignoredNames = new Set(
    [...dependabot.matchAll(/^\s*- dependency-name: "?([^"\n]+?)"?\s*$/gm)].map((m) => m[1]),
  );

  it('ignores every SDK-bundled production dependency', () => {
    const missing = Object.keys(pkg.dependencies).filter(
      (name) => name in bundled && !ignoredNames.has(name),
    );
    expect(missing).toEqual([]);
  });

  it('keeps eslint majors and typescript >=6.1 out until lint upstreams support them', () => {
    expect(dependabot).toMatch(
      /- dependency-name: eslint\s*\n\s*update-types: \["version-update:semver-major"\]/,
    );
    expect(dependabot).toMatch(/- dependency-name: typescript\s*\n\s*versions: \[">=6\.1\.0"\]/);
  });
});
