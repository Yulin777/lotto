import { drawsToNotify, shouldNotifyForDraw } from './notificationPolicy';

describe('catch-up notification policy (#108)', () => {
  it('notifies for a single inserted draw', () => {
    expect(drawsToNotify([4132])).toEqual([4132]);
    expect(shouldNotifyForDraw([4132], 4132)).toBe(true);
  });

  it('notifies only for the newest draw when a sync backfills several', () => {
    expect(drawsToNotify([4130, 4131, 4132])).toEqual([4132]);
    expect(shouldNotifyForDraw([4130, 4131, 4132], 4132)).toBe(true);
    expect(shouldNotifyForDraw([4130, 4131, 4132], 4131)).toBe(false);
    expect(shouldNotifyForDraw([4130, 4131, 4132], 4130)).toBe(false);
  });

  it('notifies for nothing when the sync inserted nothing', () => {
    expect(drawsToNotify([])).toEqual([]);
    expect(shouldNotifyForDraw([], 4132)).toBe(false);
  });
});
