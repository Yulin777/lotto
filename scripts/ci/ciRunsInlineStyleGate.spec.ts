import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..', '..');
const raw = readFileSync(join(root, '.github', 'workflows', 'ci.yml'), 'utf8');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

/**
 * The inline-style ratchet shipped with a local and pre-commit hook only, so a PR
 * could grow past the budget with nothing stopping it (#180).
 *
 * These assertions read the step as a block rather than the file as one string: a
 * commented-out step, an `if:` guard or `continue-on-error:` would all keep a plain
 * substring check green while the gate never runs (#180 review).
 */
const lines = raw.split('\n');
const isComment = (line: string) => line.trim().startsWith('#');

/** The lines of one workflow step, from its `- ` line to the next one. */
function stepBlock(name: string): string[] {
  const start = lines.findIndex((line) => !isComment(line) && line.trim() === `- name: ${name}`);
  if (start === -1) throw new Error(`no step named "${name}" in ci.yml`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^\s{6}- /.test(line));
  return [lines[start], ...(end === -1 ? rest : rest.slice(0, end))].filter((l) => !isComment(l));
}

describe('CI enforces the inline-style budget (#180)', () => {
  it('has a lint:styles script to run', () => {
    expect(pkg.scripts['lint:styles']).toBe('node scripts/ci/checkInlineStyles.cjs');
  });

  it('runs the failing variant in a step of its own', () => {
    const step = stepBlock('Inline-style budget (ratchet)').join('\n');
    expect(step).toContain('run: npm run lint:styles');
    expect(step).not.toContain('lint:styles:warn');
  });

  it('cannot be disabled without deleting it: no if, no continue-on-error', () => {
    const step = stepBlock('Inline-style budget (ratchet)').join('\n');
    expect(step).not.toMatch(/^\s*if:/m);
    expect(step).not.toMatch(/^\s*continue-on-error:/m);
  });

  it('sits in the checks job, after file-size and before the audit', () => {
    const checks = raw.slice(raw.indexOf('  checks:'), raw.indexOf('  playwright:'));
    const at = (name: string) => checks.indexOf(`- name: ${name}`);
    expect(at('Inline-style budget (ratchet)')).toBeGreaterThan(at('300-line file-size ratchet'));
    expect(at('Inline-style budget (ratchet)')).toBeLessThan(at('Dependency advisories (allowlist ratchet)'));
    expect(at('Inline-style budget (ratchet)')).toBeGreaterThan(checks.indexOf('npm ci'));
  });
});
