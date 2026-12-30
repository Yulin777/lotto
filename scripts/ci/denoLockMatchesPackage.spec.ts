import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..', '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const lock = JSON.parse(readFileSync(join(root, 'deno.lock'), 'utf8'));

const packageNames = new Set([
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.devDependencies ?? {}),
]);

const lockNames = new Set(
  (lock.workspace?.packageJson?.dependencies ?? []).map((spec: string) => {
    const rest = spec.replace(/^npm:/, '');
    const at = rest.lastIndexOf('@');
    return at > 0 ? rest.slice(0, at) : rest;
  }),
);

describe('deno.lock mirrors package.json (#111)', () => {
  it('lists no package that package.json does not have', () => {
    expect([...lockNames].filter((name) => !packageNames.has(name as string)).sort()).toEqual([]);
  });

  it('omits no package that package.json has', () => {
    expect([...packageNames].filter((name) => !lockNames.has(name)).sort()).toEqual([]);
  });
});
