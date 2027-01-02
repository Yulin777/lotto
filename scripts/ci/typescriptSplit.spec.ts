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

function workflowFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return workflowFiles(full);
    return /\.ya?ml$/.test(entry.name) ? [full] : [];
  });
}

/**
 * Every spelling that reaches the ambiguous link instead of naming a compiler (#310):
 * the `.bin/tsc` path (and its `join(root, 'node_modules', '.bin', 'tsc')` form), a bare
 * `tsc` handed to a package runner (`npx tsc --noEmit` resolves through `.bin`), a bare
 * `'tsc'` as the command of a child-process call, and a bare `tsc` at the start of a
 * shell command (`tsc --noEmit`, `… && tsc -p …`, and the flagless `run: tsc` /
 * script value `tsc` — command position plus end-of-command is still command
 * position, review of #356).
 *
 * A plain bare-word match would false-positive on the tree's legitimate uses: the
 * explicit `node_modules/typescript-7/bin/tsc`, the `join(…, 'typescript-7', 'bin',
 * 'tsc')` form, and a variable that happens to be named `tsc`. So the pattern keys on
 * command position, not on the word.
 */
const ambiguous =
  /\.bin['"]?\s*,\s*['"]tsc|\.bin[\\/]tsc|\b(?:npx|bunx)(?:\s+(?:-p|--package)(?:=|\s+)\S+|\s+--?[a-z-]+)*\s+tsc\b|\b(?:yarn|pnpm)(?:\s+(?:exec|dlx))?\s+tsc\b|\b(?:execFileSync|execSync|spawnSync|spawn|execFile|exec)\s*\(\s*['"`]tsc['"`]|(?:^\s*(?:[A-Za-z_][A-Za-z0-9_]*=\S+\s+)*|[;&|]\s*|run:\s*)tsc(?:\s+(?:--|-p\b|-b\b)|\s*$|\s*[;&|])/m;

describe('two TypeScript compilers on purpose (#286)', () => {
  it('keeps 6 for the lint layer and 7 for tsc', () => {
    expect(version('typescript')).toMatch(/^6\./);
    expect(version('typescript-7')).toMatch(/^7\./);
  });

  it('runs both typecheck scripts from the explicit TypeScript 7 binary', () => {
    expect(pkg.scripts.typecheck).toContain('node_modules/typescript-7/bin/tsc');
    expect(pkg.scripts['typecheck:ds']).toContain('node_modules/typescript-7/bin/tsc');
  });

  it('the ambiguous-link pattern bites, and only on command position (#310)', () => {
    // Positive controls: each spelling a future gate might regress to must match,
    // the way dsStandaloneTsc.spec.ts proves its own gate can fail.
    for (const bad of [
      'node_modules/.bin/tsc --noEmit',
      "join(root, 'node_modules', '.bin', 'tsc')",
      'npx tsc --noEmit',
      "execFileSync('tsc', ['--noEmit'])",
      'tsc --noEmit',
      'npm run lint && tsc -p tsconfig.json',
      'run: tsc --noEmit',
      'npx --yes tsc --noEmit',
      // Flagless command position (#356 review): the canonical simplification.
      'tsc',
      'run: tsc',
      'npm run lint && tsc',
      'tsc -b',
      'FOO=1 tsc --noEmit',
      'npx -p typescript tsc --noEmit',
      'npx --package=typescript tsc',
    ]) {
      expect(bad).toMatch(ambiguous);
    }
    // Negative controls: naming the compiler, and a variable named tsc, stay legal.
    for (const good of [
      'node node_modules/typescript-7/bin/tsc -p tsconfig.json --noEmit',
      "join(root, 'node_modules', 'typescript-7', 'bin', 'tsc')",
      "execFileSync(tsc, ['--noEmit'])",
      "describe('standalone design-system tsc (DS-9)', () => {})",
    ]) {
      expect(good).not.toMatch(ambiguous);
    }
  });

  it('no gate reaches for the ambiguous .bin/tsc link', () => {
    // Comments may name the trap; this spec defines the rule, so it is not a consumer.
    const stripComments = (source: string) =>
      source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const offenders = scriptFiles(join(root, 'scripts'))
      .filter((file) => !file.endsWith('typescriptSplit.spec.ts'))
      .filter((file) => ambiguous.test(stripComments(readFileSync(file, 'utf8'))));
    expect(offenders.map((file) => file.replace(`${root}/`, ''))).toEqual([]);
    expect(Object.entries(pkg.scripts).filter(([, cmd]) => ambiguous.test(cmd))).toEqual([]);
    // Workflows are gates too (#310): a `run: npx tsc` step would pick the same
    // arbitrary compiler, and nothing scanned .github/workflows before.
    const workflowOffenders = workflowFiles(join(root, '.github', 'workflows')).filter((file) =>
      ambiguous.test(
        readFileSync(file, 'utf8')
          .split('\n')
          .filter((line) => !line.trim().startsWith('#'))
          .join('\n'),
      ),
    );
    expect(workflowOffenders.map((file) => file.replace(`${root}/`, ''))).toEqual([]);
  });
});
