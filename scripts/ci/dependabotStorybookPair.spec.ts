import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..', '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
};
const dependabot = readFileSync(join(root, '.github', 'dependabot.yml'), 'utf8');

const ignored = new Set(
  [...dependabot.matchAll(/^\s*- dependency-name: "?([^"\n]+?)"?\s*$/gm)].map((m) => m[1]),
);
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
    expect([...ignored].filter((name) => name === 'storybook')).toHaveLength(1);
    expect([...ignored].filter((name) => name === '@storybook/react-native')).toHaveLength(1);
  });
});
