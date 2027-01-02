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
 * Scope and placement matter, not just names (#311 review): a bundled entry scoped to
 * majors only re-allows the one-minor-ahead-of-SDK break, an entry under github-actions
 * or an allow: list ignores nothing in npm, and a comment line between name and scope
 * must not hide the scope. So entries are parsed by boundary inside the npm ignore:
 * block: an entry runs from its `- dependency-name:` line to the next entry or the end
 * of the block, comment/blank lines inside it skipped.
 */
type IgnoreEntry = { name: string; scope: string };

function npmIgnoreEntries(): IgnoreEntry[] {
  const npmBlock = dependabot.split(/package-ecosystem: github-actions/)[0];
  const lines = npmBlock.split('\n');
  const ignoreAt = lines.findIndex((line) => /^\s*ignore:\s*$/.test(line));
  if (ignoreAt === -1) return [];
  const ignoreIndent = lines[ignoreAt].match(/^\s*/)![0].length;
  const entries: IgnoreEntry[] = [];
  let current: IgnoreEntry | null = null;
  for (const line of lines.slice(ignoreAt + 1)) {
    if (line.trim() === '' || line.trim().startsWith('#')) continue;
    const indent = line.match(/^\s*/)![0].length;
    if (indent <= ignoreIndent) break;
    const start = line.match(/^\s*- dependency-name: "?([^"\n]+?)"?\s*$/);
    if (start) {
      current = { name: start[1], scope: '' };
      entries.push(current);
    } else if (current && /^\s+(update-types|versions):/.test(line)) {
      current.scope += line.trim();
    }
  }
  return entries;
}

describe('dependabot ignores cover the pins (#308, #309)', () => {
  const entries = npmIgnoreEntries();
  const unscoped = new Set(entries.filter((e) => e.scope === '').map((e) => e.name));

  it('ignores every SDK-bundled dependency, unscoped, in the npm ignore list', () => {
    const all = { ...pkg.dependencies, ...pkg.devDependencies };
    const missing = Object.keys(all).filter((name) => name in bundled && !unscoped.has(name));
    expect(missing).toEqual([]);
  });

  it('keeps eslint majors and typescript >=6.1 out until lint upstreams support them', () => {
    const scopeOf = (name: string) => entries.find((e) => e.name === name)?.scope ?? '';
    expect(scopeOf('eslint')).toContain('version-update:semver-major');
    expect(scopeOf('typescript')).toContain('>=6.1.0');
  });
});
