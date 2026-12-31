import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #92 review: the a11y check is only worth having if CI runs it. Deleting the step,
// renaming the script or adding continue-on-error would silently return labels to
// hand-checked, so this pins the wiring the same way ciRunsInlineStyleGate does -
// by reading the workflow as a structure, not by looking for a substring anywhere.
const root = join(__dirname, '..', '..');
const workflow = readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

/** The lines of the `checks` job, so a step in another job cannot satisfy this. */
function jobBlock(name: string): string {
  const lines = workflow.split('\n');
  const start = lines.findIndex((line) => line === `  ${name}:`);
  if (start === -1) return '';
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^ {2}\S/.test(line));
  return (end === -1 ? rest : rest.slice(0, end)).join('\n');
}

describe('CI runs the accessibility guard (#92)', () => {
  const checks = jobBlock('checks');

  test('the checks job exists and runs the a11y script', () => {
    expect(checks).not.toBe('');
    expect(checks).toMatch(/run: npm run check:a11y\b/);
  });

  test('the script itself exists and points at the guard', () => {
    expect(pkg.scripts['check:a11y']).toContain('checkA11yLabels.cjs');
  });

  test('the step is not allowed to fail quietly', () => {
    const lines = checks.split('\n');
    const at = lines.findIndex((line) => /run: npm run check:a11y\b/.test(line));
    // Look at the step above the run line: name/if/continue-on-error live there.
    const step = lines.slice(Math.max(0, at - 4), at + 1).join('\n');
    expect(step).not.toMatch(/continue-on-error/);
    expect(step).not.toMatch(/if:\s*false/);
  });

  test('the step is not commented out', () => {
    expect(checks).not.toMatch(/^\s*#.*check:a11y/m);
  });
});
