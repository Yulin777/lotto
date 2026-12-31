import { createRequire } from 'node:module';
import { join } from 'node:path';

// The gate is a CommonJS script; load it the way a CommonJS caller would.
const { LIMIT, isCheckedFile, findViolations, findBaselineProblems, currentSizes } =
  createRequire(__filename)('./checkFileSize.cjs');

describe('300-line file-size ratchet (#105)', () => {
  it('checks app TS/TSX files and skips specs, tests and generated fixtures', () => {
    expect(isCheckedFile('features/sets/buildScreen.tsx')).toBe(true);
    expect(isCheckedFile('app/modal/guruPick.tsx')).toBe(true);
    expect(isCheckedFile('lib/payslipParser.ts')).toBe(true);
    expect(isCheckedFile('features/profile/profileScreen.spec.tsx')).toBe(false);
    expect(isCheckedFile('lib/fixtures/archive.ts')).toBe(false);
    expect(isCheckedFile('docs/decisions.md')).toBe(false);
    expect(isCheckedFile('supabase/migrations/014_x.sql')).toBe(false);
  });

  it('fails a new file over the limit', () => {
    const { newFiles } = findViolations({}, { 'app/newScreen.tsx': LIMIT + 1 });

    expect(newFiles).toEqual([{ path: 'app/newScreen.tsx', lines: LIMIT + 1 }]);
  });

  it('allows a new file exactly at the limit', () => {
    expect(findViolations({}, { 'app/newScreen.tsx': LIMIT }).newFiles).toEqual([]);
  });

  it('fails an allowlisted file that grows past its recorded size', () => {
    const baseline = { 'app/modal/guruPick.tsx': { lines: 593, issue: '#96' } };

    const { grown } = findViolations(baseline, { 'app/modal/guruPick.tsx': 601 });

    expect(grown).toEqual([{ path: 'app/modal/guruPick.tsx', was: 593, now: 601 }]);
  });

  it('allows an allowlisted file to stay at its recorded size', () => {
    const baseline = { 'app/modal/guruPick.tsx': { lines: 593, issue: '#96' } };

    expect(findViolations(baseline, { 'app/modal/guruPick.tsx': 593 }).grown).toEqual([]);
  });

  it('reports an allowlisted file that shrank, so its entry can be lowered or dropped', () => {
    const baseline = { 'lib/paisParser.ts': { lines: 313, issue: '#112' } };

    const { shrank } = findViolations(baseline, { 'lib/paisParser.ts': 288 });

    expect(shrank).toEqual([{ path: 'lib/paisParser.ts', was: 313, now: 288, issue: '#112' }]);
  });
});

describe('the ratchet cannot pass blind (#105)', () => {
  it('reports a baseline entry whose file is gone, so a recreated file cannot inherit it', () => {
    const { stale } = findViolations(
      { 'app/old.tsx': { lines: 420, issue: '#67' } },
      {},
    );

    expect(stale).toEqual([{ path: 'app/old.tsx', was: 420, issue: '#67' }]);
  });

  it('throws ENOENT when a checked directory is missing instead of checking nothing', () => {
    // Assert the specific error: a bare toThrow() passed on TypeError when
    // currentSizes was not exported, so the spec could not fail (#105).
    expect(typeof currentSizes).toBe('function');
    let caught: NodeJS.ErrnoException | undefined;
    try {
      currentSizes(join(__dirname, 'fixtures-that-do-not-exist'));
    } catch (error) {
      caught = error as NodeJS.ErrnoException;
    }
    expect(caught?.code).toBe('ENOENT');
  });

  it('rejects a baseline whose limit was raised to weaken the gate', () => {
    const problems = findBaselineProblems({ limit: LIMIT + 100, files: {} });

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(`code LIMIT is ${LIMIT}`);
  });

  it('rejects baseline entries without a real issue link', () => {
    const problems = findBaselineProblems({
      limit: LIMIT,
      files: {
        'app/a.tsx': { lines: 400, issue: 'TODO: link the refactor issue' },
        'app/b.tsx': { lines: 400 },
        'app/c.tsx': { lines: 400, issue: '#112' },
      },
    });

    expect(problems).toHaveLength(2);
  });

  it('accepts a baseline at the code limit with linked entries', () => {
    expect(
      findBaselineProblems({ limit: LIMIT, files: { 'app/c.tsx': { lines: 400, issue: '#112' } } }),
    ).toEqual([]);
  });
});
