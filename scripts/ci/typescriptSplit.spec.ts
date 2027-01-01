import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Two compilers in one tree, on purpose (#286).
 *
 * TypeScript 7 is the native build: `tsc` only, no JS compiler API, and typescript-eslint
 * refuses it (its peer is `typescript >=4.8.4 <6.1.0`). So `typescript` stays at 6 for the
 * lint layer and `typescript-7` (an npm alias) runs the typecheck.
 *
 * The trap this spec locks down: both packages publish a `tsc` bin, npm links
 * `node_modules/.bin/tsc` twice, and whichever install lands last wins. A gate that runs
 * `.bin/tsc` would typecheck with an arbitrary compiler. Every gate names its binary.
 */
const root = join(__dirname, '..', '..');
const version = (name: string) =>
  (JSON.parse(readFileSync(join(root, 'node_modules', name, 'package.json'), 'utf8')) as {
    version: string;
  }).version;
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
  scripts: Record<string, string>;
};

function scriptFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return scriptFiles(full);
    return /\.(ts|cjs|mjs|js)$/.test(entry.name) ? [full] : [];
  });
}

describe('two TypeScript compilers on purpose (#286)', () => {
  it('keeps 6 for the lint layer and 7 for tsc', () => {
    expect(version('typescript')).toMatch(/^6\./);
    expect(version('typescript-7')).toMatch(/^7\./);
  });

  it('runs both typecheck scripts from the explicit TypeScript 7 binary', () => {
    expect(pkg.scripts.typecheck).toContain('node_modules/typescript-7/bin/tsc');
    expect(pkg.scripts['typecheck:ds']).toContain('node_modules/typescript-7/bin/tsc');
  });

  it('no gate reaches for the ambiguous .bin/tsc link', () => {
    // `node_modules/.bin/tsc` and the `join(root, 'node_modules', '.bin', 'tsc')` form.
    const ambiguous = /\.bin['"]?\s*,\s*['"]tsc|\.bin\/tsc|\.bin\\\\tsc/;
    // Comments may name the trap; this spec defines the rule, so it is not a consumer.
    const stripComments = (source: string) =>
      source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const offenders = scriptFiles(join(root, 'scripts'))
      .filter((file) => !file.endsWith('typescriptSplit.spec.ts'))
      .filter((file) => ambiguous.test(stripComments(readFileSync(file, 'utf8'))));
    expect(offenders.map((file) => file.replace(`${root}/`, ''))).toEqual([]);
    expect(Object.entries(pkg.scripts).filter(([, cmd]) => ambiguous.test(cmd))).toEqual([]);
  });
});
