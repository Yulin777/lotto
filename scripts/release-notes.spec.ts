import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const { parseFragment, releaseNotes } = require('./release-notes.cjs');

function setup(fragments: Record<string, string>, changelog = '# Changelog\n\n## 2026-12-31 (old)\n\n- old line\n') {
  const dir = mkdtempSync(join(tmpdir(), 'relnotes-'));
  mkdirSync(join(dir, 'changelog', 'unreleased'), { recursive: true });
  writeFileSync(join(dir, 'changelog', 'unreleased', '.gitkeep'), '');
  for (const [name, text] of Object.entries(fragments)) writeFileSync(join(dir, 'changelog', 'unreleased', name), text);
  writeFileSync(join(dir, 'CHANGELOG.md'), changelog);
  return dir;
}

const frag = (category: string, en?: string, he?: string) =>
  ['---', 'category: ' + category, ...(en ? ['en: ' + en] : []), ...(he ? ['he: ' + he] : []), '---', ''].join('\n');

describe('release-notes script', () => {
  it('adds a dated section at the top, grouped by category, and deletes the fragments', () => {
    const dir = setup({
      'b-fix.md': frag('fixed', 'Results show Try again when loading fails.', 'התוצאות מציגות "נסו שוב" כשהטעינה נכשלת.'),
      'a-new.md': frag('new', 'A prize card on Home.'),
    });
    const r = releaseNotes(dir, { date: '2027-01-05' });
    const text = readFileSync(join(dir, 'CHANGELOG.md'), 'utf8');
    expect(text.indexOf('## 2027-01-05')).toBeLessThan(text.indexOf('## 2026-12-31 (old)'));
    expect(text).toContain('### New\n- A prize card on Home.');
    expect(text).toContain('### Fixed\n- Results show Try again when loading fails.');
    expect(text).toContain('- old line');
    expect(text.indexOf('### New')).toBeLessThan(text.indexOf('### Fixed'));
    expect(readdirSync(join(dir, 'changelog', 'unreleased'))).toEqual(['.gitkeep']);
    expect(r.en).toContain('New:\n• A prize card on Home.');
    expect(r.he).toContain('תוקן:\n• התוצאות מציגות "נסו שוב" כשהטעינה נכשלת.');
    // Missing Hebrew falls back to English.
    expect(r.he).toContain('• A prize card on Home.');
  });

  it('writes the Hebrew line into CHANGELOG.md and refreshes the app data (#158)', () => {
    const dir = setup({
      'a-new.md': frag('new', 'A What\'s new row in Profile.', 'כפתור "מה חדש" בפרופיל.'),
      'b-new.md': frag('new', 'English only line.'),
    });
    releaseNotes(dir, { date: '2027-01-05' });
    const text = readFileSync(join(dir, 'CHANGELOG.md'), 'utf8');
    expect(text).toContain('- A What\'s new row in Profile.\n  - he: כפתור "מה חדש" בפרופיל.');
    // No Hebrew line for an entry that has none.
    expect(text).toContain('- English only line.\n');
    const data = readFileSync(join(dir, 'lib', 'generated', 'changelogData.ts'), 'utf8');
    expect(data).toContain('"date": "2027-01-05"');
    expect(data).toContain('כפתור \\"מה חדש\\" בפרופיל.');
  });

  it('dry run changes nothing', () => {
    const dir = setup({ 'a.md': frag('improved', 'Faster.') });
    releaseNotes(dir, { date: '2027-01-05', dryRun: true });
    expect(readFileSync(join(dir, 'CHANGELOG.md'), 'utf8')).not.toContain('2027-01-05');
    expect(existsSync(join(dir, 'changelog', 'unreleased', 'a.md'))).toBe(true);
  });

  it('fails clearly when there are no fragments', () => {
    const dir = setup({});
    expect(() => releaseNotes(dir, { date: '2027-01-05' })).toThrow(/No fragments/);
  });

  it('rejects a bad category or missing text', () => {
    expect(() => parseFragment(frag('shiny', 'x'), 'a.md')).toThrow(/category must be one of/);
    expect(() => parseFragment(frag('fixed'), 'a.md')).toThrow(/needs an "en:" or "he:" line/);
    expect(() => parseFragment('no frontmatter', 'a.md')).toThrow(/missing frontmatter/);
  });
});
