import { evaluatePipelineHealth } from './checkPipelineHealth.cjs';

const now = new Date('2026-12-30T08:00:00.000Z');
const closedAt = '2026-12-29T20:45:00.000Z'; // Tuesday's close, ~11h before `now`

const input = (overrides: Record<string, unknown> = {}) => ({
  latestDraw: { drawNumber: 3999, date: '2026-12-29', closedAt },
  matchCount: 12,
  analyticsComputedAt: '2026-12-29T23:30:00.000Z',
  notificationRuns: 1,
  httpFailures: 0,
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

  test('fails when a pg_net send failed since the close (#99)', () => {
    const result = evaluatePipelineHealth(input({ httpFailures: 2 }));
    expect(result.ok).toBe(false);
    expect(result.problems[0]).toContain('2 pg_net send(s) failed since the close');
  });

  test('reports unreadable pg_net responses instead of a false failure', () => {
    const result = evaluatePipelineHealth(input({ httpFailures: null }));
    expect(result.ok).toBe(true);
    expect(result.summary).toContain('pg_net responses unreadable');
  });

  test('names the failed sends in the passing summary too', () => {
    expect(evaluatePipelineHealth(input()).summary).toContain('0 failed pg_net sends');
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
