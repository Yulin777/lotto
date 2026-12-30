import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Ivan, 2026-12-30: drop the win-notification wording ("Your set matched N"),
// because a win is too unlikely to be worth the code. The draw-results alert
// ("Tonight's results are in") stays, and so does the matches table, which
// My Sets and the analytics match history read for in-app match display.
const root = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');

describe('push notifications announce results, not wins', () => {
  const src = read('supabase/functions/sendNotifications/index.ts');

  it('never tells users their set matched', () => {
    expect(src).not.toMatch(/Your set matched/);
    expect(src).not.toMatch(/best_match_count/);
  });

  it('does not read the matches table to build notifications', () => {
    expect(src).not.toMatch(/from\('matches'\)/);
  });

  it('still sends the draw-results alert to users with saved sets', () => {
    expect(src).toContain("Tonight's results are in");
    expect(src).toMatch(/from\('push_tokens'\)/);
    expect(read('supabase/functions/computeMatches/index.ts')).toMatch(/sendNotifications/);
  });

  it('keeps the matches table for in-app match display', () => {
    expect(read('features/reveal/useLatestMatches.ts')).toMatch(/from\('matches'\)/);
  });
});
