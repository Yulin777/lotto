import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..', '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const lock = JSON.parse(readFileSync(join(root, 'deno.lock'), 'utf8'));

const packageNames = new Set([
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.devDependencies ?? {}),
]);

/**
 * `npm:<name>@<spec>`. A scoped name carries its own `@`, and an aliased package
 * (`typescript-7@npm:typescript@~7.1.2`, #286) keeps an `npm:` in the spec, so the name
 * ends at the first `@` after the optional scope rather than at the last one.
 */
function parseLockEntry(spec: string): [string, string] {
  const rest = spec.replace(/^npm:/, '');
  const nameEnd = rest.startsWith('@') ? rest.indexOf('@', rest.indexOf('/') + 1) : rest.indexOf('@');
  return nameEnd > 0 ? [rest.slice(0, nameEnd), rest.slice(nameEnd + 1)] : [rest, ''];
}

const lockEntries = new Map<string, string>(
  (lock.workspace?.packageJson?.dependencies ?? []).map((spec: string) => parseLockEntry(spec)),
);

const lockNames = new Set(lockEntries.keys());

/**
 * The major.minor the version resolves to. Deno records a trimmed version
 * (`@types/react@19.3` for `~19.3.0`, `react-native-url-polyfill@3` for
 * `^3.0.0`), so comparing the raw strings reports drift that is not there
 * (#111 review).
 */
function majorMinor(version: string): string {
  // An alias spec is `npm:<package>@<range>`: compare the range it points at (#286).
  const range = version.replace(/^npm:(@[^/]+\/)?[^@]+@/, '');
  const [major = '', minor = '0'] = range.replace(/^[~^>=<\s]+/, '').split('.');
  return `${major}.${minor}`;
}

describe('deno.lock mirrors package.json (#111)', () => {
  it('lists no package that package.json does not have', () => {
    expect([...lockNames].filter((name) => !packageNames.has(name as string)).sort()).toEqual([]);
  });

  it('omits no package that package.json has', () => {
    expect([...packageNames].filter((name) => !lockNames.has(name)).sort()).toEqual([]);
  });

  it('resolves every package to the version package.json asks for', () => {
    // Names alone are not the resolution input: a lock that keeps an old version
    // of the right package still resolves the old code (#111 review).
    const drifted = Object.entries({
      ...(pkg.dependencies ?? {}),
      ...(pkg.devDependencies ?? {}),
    } as Record<string, string>)
      .filter(([name]) => lockEntries.has(name))
      .filter(([name, wanted]) => majorMinor(wanted) !== majorMinor(lockEntries.get(name) as string))
      .map(([name, wanted]) => `${name}: package.json ${wanted}, deno.lock ${lockEntries.get(name)}`);

    expect(drifted.sort()).toEqual([]);
  });
});
