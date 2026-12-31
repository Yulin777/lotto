import { NOT_PERSISTED_QUERY_SCOPES, shouldPersistQuery } from './queryClient';

describe('persisted query cache filter (#63)', () => {
  it('keeps account state out of the persisted cache', () => {
    expect(shouldPersistQuery(['subscription', 'status'])).toBe(false);
    expect(shouldPersistQuery(['usage', 'smartPicks'])).toBe(false);
  });

  it('keeps the draw data that makes the app work offline', () => {
    expect(shouldPersistQuery(['draws', 'history'])).toBe(true);
    expect(shouldPersistQuery(['jackpot', 'next_draw'])).toBe(true);
    expect(shouldPersistQuery(['analytics-range', 2, 'last_30_days'])).toBe(true);
  });

  it('keeps the user own match rows, which are cleared on sign-out', () => {
    expect(shouldPersistQuery(['matches', 'latest', ['a', 'b']])).toBe(true);
  });

  it('treats a non-string or unknown scope as persistable', () => {
    expect(shouldPersistQuery([42, 'x'])).toBe(true);
    expect(shouldPersistQuery(['something-new'])).toBe(true);
  });

  it('lists exactly the scopes it excludes', () => {
    expect([...NOT_PERSISTED_QUERY_SCOPES]).toEqual(['subscription', 'usage']);
  });
});
