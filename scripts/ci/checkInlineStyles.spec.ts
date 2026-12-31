import { createRequire } from 'node:module';

// The ratchet is a CommonJS script; load it the way a CommonJS caller would.
const { RULE, countByFile, compareToBaseline } = createRequire(__filename)('./checkInlineStyles.cjs');

const report = (path: string, hits: number) => ({
  filePath: path,
  messages: [
    ...Array.from({ length: hits }, () => ({ ruleId: RULE })),
    { ruleId: 'some/other-rule' },
  ],
});

describe('inline-style budget ratchet (#106)', () => {
  it('counts only this rule, per file, and skips clean files', () => {
    expect(countByFile([report('/repo/app/a.tsx', 2), { filePath: '/repo/app/b.tsx', messages: [] }], '/repo')).toEqual({
      'app/a.tsx': 2,
    });
  });

  it('fails a file that grows past its baseline', () => {
    const { regressions } = compareToBaseline({ 'app/a.tsx': 2 }, { 'app/a.tsx': 3 });

    expect(regressions).toEqual([{ file: 'app/a.tsx', was: 2, now: 3 }]);
  });

  it('fails a new file that is over the budget', () => {
    const { regressions } = compareToBaseline({}, { 'app/new.tsx': 1 });

    expect(regressions).toEqual([{ file: 'app/new.tsx', was: 0, now: 1 }]);
  });

  it('reports a fixed file so the baseline can be lowered', () => {
    const { improvements } = compareToBaseline({ 'app/a.tsx': 4, 'app/b.tsx': 1 }, { 'app/a.tsx': 2 });

    expect(improvements).toEqual([
      { file: 'app/a.tsx', was: 4, now: 2 },
      { file: 'app/b.tsx', was: 1, now: 0 },
    ]);
  });

  it('passes when nothing grew', () => {
    expect(compareToBaseline({ 'app/a.tsx': 2 }, { 'app/a.tsx': 2 }).regressions).toEqual([]);
  });
});

describe('the styles gate cannot pass blind (#106)', () => {
  it('throws on a fatal parse error instead of dropping the file', () => {
    const report = [
      { filePath: '/repo/app/broken.tsx', messages: [{ ruleId: null, fatal: true, message: 'Parsing error' }] },
    ];
    expect(() => countByFile(report, '/repo')).toThrow(/could not parse app\/broken\.tsx/);
  });
});
