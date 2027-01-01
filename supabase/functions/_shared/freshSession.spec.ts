import { checkSignInFreshness, freshnessAppliesTo } from './freshSession';

const NOW = 1_800_000_000;
const iso = (secondsAgo: number) => new Date((NOW - secondsAgo) * 1000).toISOString();

describe('fresh sign-in check for account deletion (#46)', () => {
  it('accepts a sign-in inside the window', () => {
    expect(checkSignInFreshness(iso(60), NOW)).toEqual({ fresh: true, signedInAt: NOW - 60 });
  });

  it('accepts a sign-in exactly at the edge of the window', () => {
    expect(checkSignInFreshness(iso(300), NOW).fresh).toBe(true);
  });

  it('rejects a session whose sign-in was an hour ago', () => {
    expect(checkSignInFreshness(iso(3600), NOW)).toMatchObject({ fresh: false, reason: 'stale' });
  });

  // The reason this reads last_sign_in_at and not the token: a refresh mints a
  // new token for a session that was signed in days ago, and the session is
  // still not evidence that the owner is at the keyboard.
  it('rejects a session that was refreshed recently but signed in long ago', () => {
    const refreshedOldSession = iso(3 * 24 * 3600);
    expect(checkSignInFreshness(refreshedOldSession, NOW)).toMatchObject({ fresh: false, reason: 'stale' });
  });

  it('rejects a user with no recorded sign-in', () => {
    expect(checkSignInFreshness(null, NOW)).toEqual({ fresh: false, reason: 'missing' });
    expect(checkSignInFreshness(undefined, NOW)).toEqual({ fresh: false, reason: 'missing' });
    expect(checkSignInFreshness('not-a-date', NOW)).toEqual({ fresh: false, reason: 'missing' });
  });

  it('does not reject a sign-in whose clock is slightly ahead of ours', () => {
    expect(checkSignInFreshness(iso(-5), NOW).fresh).toBe(true);
  });

  it('honours a shorter window when one is passed', () => {
    expect(checkSignInFreshness(iso(90), NOW, 60).fresh).toBe(false);
  });
});

describe('freshnessAppliesTo (#46 review)', () => {
  it('applies the rule to a real account', () => {
    expect(freshnessAppliesTo({ is_anonymous: false })).toBe(true);
    expect(freshnessAppliesTo({})).toBe(true);
  });

  it('does not apply it to an anonymous session, which has no sign-in to repeat', () => {
    expect(freshnessAppliesTo({ is_anonymous: true })).toBe(false);
  });
});
