import { checkSessionFreshness, issuedAtFromToken } from './freshSession';

// A JWT is three base64url parts; only the payload matters here, because the
// caller verifies the signature and this only reads `iat` (#46).
const tokenWithIat = (iat: number | string | null) => {
  const payload = btoa(JSON.stringify(iat === null ? { sub: 'user-1' } : { sub: 'user-1', iat }));
  return `header.${payload.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.signature`;
};

const NOW = 1_800_000_000;

describe('fresh session check for account deletion (#46)', () => {
  it('reads the issued-at claim from the token payload', () => {
    expect(issuedAtFromToken(tokenWithIat(NOW - 30))).toBe(NOW - 30);
  });

  it('accepts a token minted inside the window', () => {
    expect(checkSessionFreshness(tokenWithIat(NOW - 60), NOW)).toEqual({ fresh: true, issuedAt: NOW - 60 });
  });

  it('accepts a token minted exactly at the edge of the window', () => {
    expect(checkSessionFreshness(tokenWithIat(NOW - 300), NOW).fresh).toBe(true);
  });

  it('rejects a session that has been open for an hour', () => {
    const result = checkSessionFreshness(tokenWithIat(NOW - 3600), NOW);
    expect(result.fresh).toBe(false);
    expect(result).toMatchObject({ reason: 'stale', issuedAt: NOW - 3600 });
  });

  it('rejects a token with no issued-at claim', () => {
    expect(checkSessionFreshness(tokenWithIat(null), NOW)).toEqual({ fresh: false, reason: 'malformed' });
  });

  it('rejects a token that is not a JWT', () => {
    expect(checkSessionFreshness('not-a-token', NOW)).toEqual({ fresh: false, reason: 'malformed' });
  });

  it('does not reject a token whose clock is slightly ahead of ours', () => {
    expect(checkSessionFreshness(tokenWithIat(NOW + 5), NOW).fresh).toBe(true);
  });

  it('honours a shorter window when one is passed', () => {
    expect(checkSessionFreshness(tokenWithIat(NOW - 90), NOW, 60).fresh).toBe(false);
  });
});
