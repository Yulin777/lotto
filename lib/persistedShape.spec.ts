import { readFileSync } from 'fs';
import { join } from 'path';

const { persistedShape } = require('../scripts/persistedShape.cjs');

/**
 * Guard: persisted query keys/shapes may only change together with persistBuster,
 * otherwise returning users keep stale cached shapes.
 * When this fails: bump persistBuster in lib/queryClient.ts, then run
 *   node scripts/persistedShape.cjs --print > lib/fixtures/persistedShape.json
 */
describe('persisted cache shape guard', () => {
  const snapshot = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'persistedShape.json'), 'utf8'));
  const current = persistedShape(join(__dirname, '..'));

  it('records the current persistBuster', () => {
    expect(current.buster).toBe(snapshot.buster);
  });

  it('fails when a persisted query key, select or store changes without a new snapshot', () => {
    expect(current.shape).toEqual(snapshot.shape);
  });

  it('a changed shape requires a changed buster (snapshot ties shape to buster)', () => {
    const shapeChanged = JSON.stringify(current.shape) !== JSON.stringify(snapshot.shape);
    if (shapeChanged) expect(current.buster).not.toBe(snapshot.buster);
  });
});
