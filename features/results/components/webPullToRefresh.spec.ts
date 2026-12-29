import { pullDistance, PULL_THRESHOLD } from './webPullToRefresh';

describe('pullDistance', () => {
  it('ignores upward movement', () => {
    expect(pullDistance(-40)).toBe(0);
  });

  it('applies resistance', () => {
    expect(pullDistance(80)).toBe(40);
    expect(pullDistance(80)).toBeLessThan(PULL_THRESHOLD);
    expect(pullDistance(160)).toBeGreaterThanOrEqual(PULL_THRESHOLD);
  });

  it('caps the pull distance', () => {
    expect(pullDistance(1000)).toBe(120);
  });
});
