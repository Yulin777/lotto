import { createRequire } from 'node:module';

// The gate is a CommonJS script; load it the way a CommonJS caller would.
const { assertUsableReport, collectAdvisories, compareAllowlist, unexplainedPackages } = createRequire(__filename)('./checkAudit.cjs');

const audit = {
  vulnerabilities: {
    'cross-spawn': {
      severity: 'critical',
      via: [
        {
          name: 'cross-spawn',
          severity: 'critical',
          title: 'Command injection on Windows',
          url: 'https://github.com/advisories/GHSA-ghv9-86vm-4v8m',
        },
      ],
    },
    'node-forge': {
      severity: 'high',
      via: [
        'other-package',
        { name: 'node-forge', severity: 'high', url: 'https://github.com/advisories/GHSA-wh4r-fjr5-fj52' },
      ],
    },
  },
};

describe('npm audit allowlist (#94)', () => {
  it('collects one entry per advisory and skips string "via" entries', () => {
    expect(collectAdvisories(audit)).toEqual([
      { id: 'GHSA-ghv9-86vm-4v8m', package: 'cross-spawn', severity: 'critical' },
      { id: 'GHSA-wh4r-fjr5-fj52', package: 'node-forge', severity: 'high' },
    ]);
  });

  it('fails on an advisory the allowlist does not name', () => {
    const allowlist = { packages: { 'cross-spawn': { advisories: ['GHSA-ghv9-86vm-4v8m'] } } };

    const { unexpected } = compareAllowlist(allowlist, collectAdvisories(audit));

    expect(unexpected).toEqual([
      { id: 'GHSA-wh4r-fjr5-fj52', package: 'node-forge', severity: 'high' },
    ]);
  });

  it('passes when every reported advisory is allowlisted', () => {
    const allowlist = {
      packages: {
        'cross-spawn': { advisories: ['GHSA-ghv9-86vm-4v8m'] },
        'node-forge': { advisories: ['GHSA-wh4r-fjr5-fj52'] },
      },
    };

    const { unexpected, stale } = compareAllowlist(allowlist, collectAdvisories(audit));

    expect(unexpected).toEqual([]);
    expect(stale).toEqual([]);
  });

  it('reports allowlisted advisories that no longer appear, so the list can shrink', () => {
    const allowlist = {
      packages: {
        'cross-spawn': { advisories: ['GHSA-ghv9-86vm-4v8m'] },
        'node-forge': { advisories: ['GHSA-wh4r-fjr5-fj52'] },
        picomatch: { advisories: ['GHSA-c2c7-rcm5-vvqj'] },
      },
    };

    const { stale } = compareAllowlist(allowlist, collectAdvisories(audit));

    expect(stale).toEqual(['GHSA-c2c7-rcm5-vvqj']);
  });

  test('fails closed when npm audit returns an error payload instead of a report', () => {
    expect(() => assertUsableReport({ error: { code: 'ENETUNREACH', summary: 'registry unreachable' } })).toThrow(/did not return a report/);
  });

  test('fails closed when the report has no metadata', () => {
    expect(() => assertUsableReport({ vulnerabilities: {} })).toThrow(/did not return a report/);
  });

  test('accepts a real report', () => {
    expect(() => assertUsableReport({ metadata: { vulnerabilities: { total: 0 } }, vulnerabilities: {} })).not.toThrow();
  });
});

describe('every accepted advisory carries its reason (#94 review)', () => {
  it('flags an entry with no reason and one left as a TODO', () => {
    const allowlist = {
      packages: {
        'no-reason': { severity: 'low', why: '', advisories: ['GHSA-aaaa-aaaa-aaaa'] },
        'still-a-todo': { severity: 'high', why: 'TODO: say why this advisory is accepted', advisories: ['GHSA-bbbb-bbbb-bbbb'] },
        explained: { severity: 'moderate', why: 'Build tooling only.', advisories: ['GHSA-cccc-cccc-cccc'] },
      },
    };

    expect(unexplainedPackages(allowlist)).toEqual(['no-reason', 'still-a-todo']);
  });
});
