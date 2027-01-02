import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..', '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
};
const dependabot = readFileSync(join(root, '.github', 'dependabot.yml'), 'utf8');

/**
 * Every `dependency-name:` value in the file, in order, duplicates kept (#310).
 *
 * The old extraction was a Set built from entries alone on their line, which had two
 * blind spots: a duplicated entry collapsed to one, so "exactly once" could never
 * fail, and an inline form (`- { dependency-name: storybook }`, or a trailing
 * comment after the name) was invisible. Counting occurrences of the key itself
 * sees both. Comment lines are dropped first, so prose naming the key is not an
 * entry; a trailing comment after a real entry still counts the entry, because the
 * name capture stops at whitespace, `}`, `,` or `#`.
 */
function dependencyNames(source: string): string[] {
  const code = source
    .split('\n')
    .filter((line) => !line.trim().startsWith('#'))
    .join('\n');
  return [...code.matchAll(/dependency-name:\s*"?([^"\s,}#]+)"?/g)].map((m) => m[1]);
}

const ignored = dependencyNames(dependabot);
const all = { ...pkg.dependencies, ...pkg.devDependencies };

/**
 * #279: Storybook is one matched pair at an exact version
 * (docs/decisions/2027-01-01-storybook.md). Dependabot proposing `storybook` alone is wrong by
 * design, so both names are ignored and the aligned bump is a hand PR.
 */
describe('Storybook stays a matched pair (#279)', () => {
  it('pins both packages at the same exact version, with no range', () => {
    expect(all.storybook).toMatch(/^\d+\.\d+\.\d+$/);
    expect(all['@storybook/react-native']).toBe(all.storybook);
  });

  it('keeps both out of Dependabot, so neither can move alone', () => {
    expect(ignored.filter((name) => name === 'storybook')).toHaveLength(1);
    expect(ignored.filter((name) => name === '@storybook/react-native')).toHaveLength(1);
  });

  it('ignores the SDK-pinned NetInfo exactly once (#310)', () => {
    // The dependabot.yml comment states the rule for SDK-pinned packages: one
    // ignore entry, so `expo install` and Dependabot stop undoing each other.
    // dependabotIgnores.spec.ts proves an unscoped entry exists (it is in
    // expo's bundledNativeModules); this pins that there is not a second one.
    expect(ignored.filter((name) => name === '@react-native-community/netinfo')).toHaveLength(1);
  });

  it('counts inline and duplicated entries, not just alone-on-a-line ones (#310)', () => {
    const fixture = [
      '    ignore:',
      '      - dependency-name: storybook',
      '      - { dependency-name: "@storybook/react-native" }',
      '      - dependency-name: "@react-native-community/netinfo" # SDK pin',
      '      - dependency-name: "@react-native-community/netinfo"',
      '      # - dependency-name: commented-out',
    ].join('\n');
    const names = dependencyNames(fixture);
    expect(names.filter((name) => name === 'storybook')).toHaveLength(1);
    expect(names.filter((name) => name === '@storybook/react-native')).toHaveLength(1);
    // The duplicate is visible, which is what makes the exactly-once pins bite.
    expect(names.filter((name) => name === '@react-native-community/netinfo')).toHaveLength(2);
    expect(names).not.toContain('commented-out');
  });
});
