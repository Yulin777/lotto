import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Ivan, 2026-12-30: drop the win-notification wording ("Your set matched N"),
// because a win is too unlikely to be worth the code. The draw-results alert
// ("Tonight's results are in") stays, and so does the matches table, which
// My Sets and the analytics match history read for in-app match display.
const root = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');

describe('push notifications announce results, not wins', () => {
  const raw = read('supabase/functions/sendNotifications/index.ts');
  // Comments explain the removed wording, so only code is checked.
  const src = raw.replace(/\/\/.*$/gm, '');

  it('never tells users their set matched or won', () => {
    expect(src).not.toMatch(/matched/i);
    expect(src).not.toMatch(/\b(won|win|winner)\b/i);
    expect(src).not.toMatch(/best_match_count/);
  });

  it('sends exactly the results alert, without promising a tap action', () => {
    expect(src).toContain(`const body = "Tonight's results are in";`);
    expect(src).toContain(`title: 'Lotto Results'`);
    expect(src).not.toMatch(/tap to reveal/i);
    expect(src).not.toMatch(/screen:/);
  });

  it('fails loudly when the set-owner lookup fails', () => {
    expect(src).toMatch(/Set owner fetch failed/);
    expect(src).toMatch(/Set owner fetch failed[\s\S]*?500/);
  });

  it('does not push for a backfilled draw older than the latest stored draw', () => {
    expect(src).toMatch(/drawNumber < latestDraw\.draw_number/);
  });

  it('does not read the matches table to build notifications', () => {
    expect(src).not.toMatch(/from\('matches'\)/);
  });

  it('still sends the draw-results alert to users with saved sets', () => {
    expect(src).toContain("Tonight's results are in");
    expect(src).toMatch(/from\('push_tokens'\)/);
    expect(read('supabase/functions/computeMatches/index.ts')).toMatch(/sendNotifications/);
  });

  it('keeps in-app match display on the matches data', () => {
    // The latest match per set comes from the matches_latest view over the same
    // table, so in-app display still reads saved matches (#91).
    expect(read('features/reveal/matchesRepository.ts')).toMatch(/from\('matches_latest'\)/);
  });
});
