import { createRequire } from 'node:module';

// The ratchet is a CommonJS script; load it the way a CommonJS caller would.
const { countProblems, compareToBaseline } = createRequire(__filename)('./checkLintRatchet.cjs');

describe('full-lint ratchet (#86)', () => {
  it('counts problems per file and rule', () => {
    const report = [
      {
        filePath: '/repo/app/a.tsx',
        messages: [{ ruleId: 'react-hooks/refs' }, { ruleId: 'react-hooks/refs' }],
      },
      { filePath: '/repo/lib/b.ts', messages: [{ ruleId: null }] },
    ];

    expect(countProblems(report, '/repo')).toEqual({
      'app/a.tsx react-hooks/refs': 2,
      'lib/b.ts fatal': 1,
    });
  });

  it('fails on a new problem even when another file improved', () => {
    const baseline = { 'app/a.tsx react-hooks/refs': 2, 'lib/b.ts no-unused-vars': 1 };
    const current = { 'app/a.tsx react-hooks/refs': 1, 'lib/c.ts react-hooks/refs': 1 };

    const { regressions, improvements } = compareToBaseline(baseline, current);

    expect(regressions).toEqual([{ key: 'lib/c.ts react-hooks/refs', was: 0, now: 1 }]);
    expect(improvements).toEqual([
      { key: 'app/a.tsx react-hooks/refs', was: 2, now: 1 },
      { key: 'lib/b.ts no-unused-vars', was: 1, now: 0 },
    ]);
  });

  it('passes when nothing grew', () => {
    const counts = { 'app/a.tsx react-hooks/refs': 2 };

    expect(compareToBaseline(counts, { ...counts }).regressions).toEqual([]);
  });

  it('reports a fixed file so the baseline can be lowered', () => {
    const { improvements } = compareToBaseline({ 'app/a.tsx react-hooks/refs': 2 }, {});

    expect(improvements).toEqual([{ key: 'app/a.tsx react-hooks/refs', was: 2, now: 0 }]);
  });
});
