import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDateOnly, buildStamp, formatBuildStamp, getBuildInfo, shortCommit } from './buildInfo';
jest.mock('expo-constants', () => ({ expoConfig: { version: '1.0.0' } }));

describe('shortCommit', () => {
  it('shortens a full SHA to 7 chars', () => {
    expect(shortCommit('3ba9cf7714cc9c9e0fc8bafa1017deebfabb7457')).toBe('3ba9cf7');
  });
  it('keeps an already-short SHA and lowercases it', () => {
    expect(shortCommit('ABC1234')).toBe('abc1234');
  });
  it.each([undefined, null, '', 'dev', 'not-a-sha', 'abc123', 'g'.repeat(40)])(
    'falls back to dev for %p',
    (raw) => expect(shortCommit(raw)).toBe('dev'),
  );
});

describe('buildDateOnly', () => {
  it('keeps a plain date and strips a time part', () => {
    expect(buildDateOnly('2027-01-02')).toBe('2027-01-02');
    expect(buildDateOnly('2027-01-02T09:56:12Z')).toBe('2027-01-02');
  });
  it.each([undefined, null, '', 'dev', '02/01/2027', '2027-13-01', '2027-02-30', '2027-01-02Tgarbage', '9999-12-31', '2027-01-02T99:99'])(
    'falls back to dev for %p',
    (raw) => expect(buildDateOnly(raw)).toBe('dev'),
  );
});

describe('formatBuildStamp', () => {
  it('formats version, short commit and build date', () => {
    expect(
      formatBuildStamp({ version: '1.0.0', commit: '3ba9cf7714cc', buildDate: '2027-01-02' }),
    ).toBe('1.0.0 · 3ba9cf7 · 2027-01-02');
  });
  it('is honest in dev instead of inventing a commit', () => {
    expect(formatBuildStamp({ version: '1.0.0', commit: 'dev', buildDate: 'dev' })).toBe(
      '1.0.0 · dev · dev',
    );
  });
});

describe('getBuildInfo env wiring', () => {
  const origCommit = process.env.EXPO_PUBLIC_BUILD_COMMIT;
  const origDate = process.env.EXPO_PUBLIC_BUILD_DATE;
  afterEach(() => {
    if (origCommit === undefined) delete process.env.EXPO_PUBLIC_BUILD_COMMIT;
    else process.env.EXPO_PUBLIC_BUILD_COMMIT = origCommit;
    if (origDate === undefined) delete process.env.EXPO_PUBLIC_BUILD_DATE;
    else process.env.EXPO_PUBLIC_BUILD_DATE = origDate;
  });

  it('reads commit and date from the EXPO_PUBLIC env vars, not swapped', () => {
    process.env.EXPO_PUBLIC_BUILD_COMMIT = '3ba9cf7714cc9c9e0fc8bafa1017deebfabb7457';
    process.env.EXPO_PUBLIC_BUILD_DATE = '2027-01-02';
    const info = getBuildInfo();
    expect(info.commit).toBe('3ba9cf7714cc9c9e0fc8bafa1017deebfabb7457');
    expect(info.buildDate).toBe('2027-01-02');
    expect(buildStamp()).toMatch(/^\d+\.\d+\.\d+ · 3ba9cf7 · 2027-01-02$/);
  });

  it('falls back to dev when env vars are absent', () => {
    delete process.env.EXPO_PUBLIC_BUILD_COMMIT;
    delete process.env.EXPO_PUBLIC_BUILD_DATE;
    expect(getBuildInfo()).toMatchObject({ commit: 'dev', buildDate: 'dev' });
  });
});

describe('honesty leftovers', () => {
  it('missing/garbage version is dev, not invented', () => {
    expect(formatBuildStamp({ version: 'dev', commit: 'dev', buildDate: 'dev' })).toBe(
      'dev · dev · dev',
    );
    expect(formatBuildStamp({ version: '1.0.0garbage', commit: 'dev', buildDate: 'dev' })).toBe(
      'dev · dev · dev',
    );
  });
  it('keeps literal EXPO_PUBLIC access so Metro inlines the values', () => {
    const source = readFileSync(join(__dirname, 'buildInfo.ts'), 'utf8');
    expect(source).toContain('process.env.EXPO_PUBLIC_BUILD_COMMIT');
    expect(source).toContain('process.env.EXPO_PUBLIC_BUILD_DATE');
  });
});
