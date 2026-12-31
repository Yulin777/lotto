import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ci = readFileSync(join(__dirname, '..', '..', '.github', 'workflows', 'ci.yml'), 'utf8');

// Jest used to run before Deno was installed, so a test that shells out to Deno
// could quietly download an unpinned copy mid-run (#127).
describe('CI installs Deno before it runs Jest (#127)', () => {
  const install = ci.indexOf('denoland/setup-deno');
  const jest = ci.indexOf('npx jest --ci');

  it('installs Deno in the checks job', () => {
    expect(install).toBeGreaterThan(-1);
  });

  it('does it before the Jest step', () => {
    expect(install).toBeLessThan(jest);
  });

  it('keeps the edge-function type-check after it, using the installed Deno', () => {
    const check = ci.indexOf('deno check --quiet');
    expect(check).toBeGreaterThan(install);
    // No workflow step may download Deno on the fly; the local check:edge script
    // still can, for a developer without Deno installed.
    const steps = ci.split('\n').filter((line) => line.trim().startsWith('- run:'));
    expect(steps.some((line) => line.includes('npx --yes deno'))).toBe(false);
  });
});
