import { evaluatePipelineHealth, israelClose } from './checkPipelineHealth.cjs';

const now = new Date('2026-12-30T08:00:00.000Z');
const closedAt = '2026-12-29T20:45:00.000Z'; // Tuesday's close, ~11h before `now`

const input = (overrides: Record<string, unknown> = {}) => ({
  latestDraw: { drawNumber: 3999, date: '2026-12-29', closedAt },
  matchCount: 12,
  analyticsComputedAt: '2026-12-29T23:30:00.000Z',
  notificationRuns: 1,
  httpReport: { snapshots: 8, inWindow: 0, afterWindow: 0 },
  liveFailures: null,
  now,
  ...overrides,
});

describe('evaluatePipelineHealth', () => {
  test('passes when the whole chain ran for the latest draw', () => {
    const result = evaluatePipelineHealth(input());
    expect(result.ok).toBe(true);
    expect(result.problems).toEqual([]);
  });

  test('fails when no draw is stored', () => {
    const result = evaluatePipelineHealth(input({ latestDraw: null }));
    expect(result.ok).toBe(false);
    expect(result.problems).toEqual(['no draw is stored']);
  });

  test('fails when matches were never computed for the latest draw', () => {
    const result = evaluatePipelineHealth(input({ matchCount: 0 }));
    expect(result.ok).toBe(false);
    expect(result.problems[0]).toContain('no matches computed');
  });

  test('fails when the analytics cache predates the close', () => {
    const result = evaluatePipelineHealth(input({ analyticsComputedAt: '2026-12-28T10:00:00.000Z' }));
    expect(result.ok).toBe(false);
    expect(result.problems[0]).toContain('analytics were last computed before the close');
  });

  test('fails when no notification run was recorded for the draw', () => {
    const result = evaluatePipelineHealth(input({ notificationRuns: 0 }));
    expect(result.ok).toBe(false);
    expect(result.problems[0]).toContain('no notification run recorded');
  });

  test('fails when a send failed inside the draw-night window (#99)', () => {
    const result = evaluatePipelineHealth(input({ httpReport: { snapshots: 8, inWindow: 2, afterWindow: 0 } }));
    expect(result.ok).toBe(false);
    expect(result.problems[0]).toContain('2 pg_net send(s) failed during the draw-night window');
  });

  test('warns, but does not fail, for a send that failed after the window', () => {
    // A transient 500 the next hourly sync retried is not worth an issue (#199 review).
    const result = evaluatePipelineHealth(input({ httpReport: { snapshots: 8, inWindow: 0, afterWindow: 1 } }));
    expect(result.ok).toBe(true);
    expect(result.warnings?.[0]).toContain('1 pg_net send(s) failed after the draw-night window');
    expect(result.summary).toContain('Warning:');
  });

  test('fails when the failure history cannot be read at all', () => {
    // The wrong-column blocker shipped green because an unreadable report passed.
    const result = evaluatePipelineHealth(input({ httpReport: null }));
    expect(result.ok).toBe(false);
    expect(result.problems[0]).toContain('could not be read');
  });

  test('falls back to the live count until a snapshot covers the window', () => {
    const none = { snapshots: 0, inWindow: 0, afterWindow: 0 };
    expect(evaluatePipelineHealth(input({ httpReport: none, liveFailures: 0 })).ok).toBe(true);
    expect(evaluatePipelineHealth(input({ httpReport: none, liveFailures: 0 })).warnings?.[0]).toContain(
      'no pg_net snapshot covers this window yet',
    );

    const failing = evaluatePipelineHealth(input({ httpReport: none, liveFailures: 3 }));
    expect(failing.ok).toBe(false);
    expect(failing.problems[0]).toContain('3 pg_net send(s) failed since the close');

    const unreadable = evaluatePipelineHealth(input({ httpReport: none, liveFailures: null }));
    expect(unreadable.ok).toBe(false);
    expect(unreadable.problems[0]).toContain('live response log is unreadable');
  });

  test('names the send counts in the passing summary too', () => {
    expect(evaluatePipelineHealth(input()).summary).toContain('0 failed pg_net sends in the draw-night window');
  });

  test('reads the close in Israel time, not as a fixed winter offset', () => {
    // 22:45 IST is 20:45Z; 22:45 IDT is 19:45Z. The old code hardcoded the winter one.
    expect(israelClose('2026-12-29')).toBe('2026-12-29T20:45:00.000Z');
    expect(israelClose('2026-07-15')).toBe('2026-07-15T19:45:00.000Z');
  });

  test('fails when analytics have never been computed', () => {
    const result = evaluatePipelineHealth(input({ analyticsComputedAt: null }));
    expect(result.ok).toBe(false);
    expect(result.problems[0]).toContain('analytics have never been computed');
  });

  test('skips the notification check when the table does not exist yet', () => {
    const result = evaluatePipelineHealth(input({ notificationRuns: null }));
    expect(result.ok).toBe(true);
  });

  test('does not complain before the grace window has passed', () => {
    const justClosed = new Date('2026-12-29T22:00:00.000Z');
    const result = evaluatePipelineHealth(
      input({ now: justClosed, matchCount: 0, analyticsComputedAt: '2026-12-29T20:00:00.000Z', notificationRuns: 0 }),
    );
    expect(result.ok).toBe(true);
  });

  test('reports a missing count function instead of a false failure', () => {
    const result = evaluatePipelineHealth(input({ matchCount: null }));
    expect(result.ok).toBe(false);
    expect(result.problems.join(' ')).toContain('could not be counted');
  });

  test('still fails when the count is zero after the grace window', () => {
    const result = evaluatePipelineHealth(input({ matchCount: 0 }));
    expect(result.ok).toBe(false);
    expect(result.problems.join(' ')).toContain('no matches computed');
  });
});
