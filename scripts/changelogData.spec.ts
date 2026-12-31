/* eslint-disable @typescript-eslint/no-require-imports -- the module under test is CommonJS (.cjs), so it is required rather than imported */
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { parseChangelog, build, writeModule, OUT } = require('./changelogData.cjs');

const SAMPLE = `# Changelog

## 2027-01-05

### New
- Profile shows a What's new row.
  - he: בפרופיל מופיע כפתור "מה חדש".
- Second new line.

### Fixed
- Results show Try again.

## 2026-12-31 (changes from Dec 23 to Dec 31)

### Security
- Safer sign-in.
`;

describe('changelogData', () => {
  it('parses releases, categories and both languages', () => {
    const releases = parseChangelog(SAMPLE);
    expect(releases.map((r: { date: string }) => r.date)).toEqual(['2027-01-05', '2026-12-31']);
    expect(releases[1].note).toBe('(changes from Dec 23 to Dec 31)');
    expect(releases[0].groups.map((g: { category: string }) => g.category)).toEqual(['new', 'fixed']);
    expect(releases[0].groups[0].entries).toEqual([
      { en: "Profile shows a What's new row.", he: 'בפרופיל מופיע כפתור "מה חדש".' },
      { en: 'Second new line.', he: '' },
    ]);
    expect(releases[1].groups[0].entries[0]).toEqual({ en: 'Safer sign-in.', he: '' });
  });

  it('rejects an unknown category heading rather than dropping its bullets', () => {
    // Was silently skipped before the review; a typo there would ship missing
    // release notes with nothing to notice it (#158).
    expect(() => parseChangelog('## 2027-01-05\n\n### Notes\n- not a category\n')).toThrow(
      /unknown category heading "Notes"/,
    );
  });

  it('writes a typed module from CHANGELOG.md', () => {
    const dir = mkdtempSync(join(tmpdir(), 'changelogdata-'));
    writeFileSync(join(dir, 'CHANGELOG.md'), SAMPLE);
    const source = writeModule(dir);
    expect(readFileSync(join(dir, OUT), 'utf8')).toBe(source);
    expect(source).toContain('export const changelogReleases: ChangelogRelease[] =');
    expect(source).toContain('בפרופיל מופיע כפתור');
  });

  it('keeps the committed module in step with CHANGELOG.md', () => {
    const root = join(__dirname, '..');
    // Fails when someone edits CHANGELOG.md without regenerating the module (#158).
    expect(readFileSync(join(root, OUT), 'utf8')).toBe(build(root));
  });
});

describe('changelogData review fixes (#158)', () => {
  it('refuses a release heading that is not a real date', () => {
    // "## Unreleased" would otherwise sort above every dated release and render as
    // the newest one in the app (#175 review).
    expect(() => parseChangelog('## Unreleased\n\n### New\n- x\n')).toThrow(/does not start with a YYYY-MM-DD date/);
    expect(() => parseChangelog('## 2027-13-99\n\n### New\n- x\n')).toThrow(/is not a real date/);
    expect(() => parseChangelog('## 2027-02-30\n\n### New\n- x\n')).toThrow(/is not a real date/);
  });

  it('returns releases newest first whatever order the file is in', () => {
    const markdown = '## 2026-12-01\n\n### New\n- older\n\n## 2027-02-01\n\n### New\n- newer\n';
    expect(parseChangelog(markdown).map((r: { date: string }) => r.date)).toEqual([
      '2027-02-01',
      '2026-12-01',
    ]);
  });
});

describe('every release is in both languages (#72)', () => {
  it('has a Hebrew line for every English entry in the committed changelog', () => {
    const releases = parseChangelog(readFileSync(join(__dirname, '..', 'CHANGELOG.md'), 'utf8'));
    const missing: string[] = [];
    for (const release of releases) {
      for (const group of release.groups) {
        for (const entry of group.entries) {
          if (!entry.he || entry.he.trim() === '') missing.push(`${release.date}: ${entry.en}`);
        }
      }
    }
    // The 2026-12-31 section was backfilled by hand (#72). A new release generated
    // from a fragment that carries only `en:` lands here.
    expect(missing).toEqual([]);
  });
});
