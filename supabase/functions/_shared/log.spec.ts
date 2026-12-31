import { createLogger } from './log';

describe('createLogger (#99)', () => {
  let logs: string[];
  let errors: string[];
  let warns: string[];
  beforeEach(() => {
    logs = [];
    errors = [];
    warns = [];
    jest.spyOn(console, 'log').mockImplementation((...args: unknown[]) => void logs.push(String(args[0])));
    jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => void errors.push(String(args[0])));
    jest.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => void warns.push(String(args[0])));
  });
  afterEach(() => jest.restoreAllMocks());

  it('names the function before the draw is known', () => {
    createLogger('fetchDrawResults').info('start');
    expect(logs[0]).toBe('[fetchDrawResults] start');
  });

  it('carries the draw on every line once it is known', () => {
    const log = createLogger('computeMatches', 3999);
    log.info('start');
    log.error('failed');
    log.warn('one set failed');
    expect(logs[0]).toBe('[computeMatches draw=3999] start');
    expect(errors[0]).toBe('[computeMatches draw=3999] failed');
    expect(warns[0]).toBe('[computeMatches draw=3999] one set failed');
  });

  it('returns a new logger instead of changing the old one', () => {
    // Two requests interleave at every await in one isolate; a logger that changed
    // in place would stamp the second request's lines with the first request's draw.
    const base = createLogger('sendNotifications');
    const first = base.withDraw(3999);
    const second = base.withDraw(4000);
    first.info('one');
    second.info('two');
    base.info('base');
    expect(logs).toEqual([
      '[sendNotifications draw=3999] one',
      '[sendNotifications draw=4000] two',
      '[sendNotifications] base',
    ]);
  });

  it('refuses a number that is not a positive integer', () => {
    for (const bad of [-5, 3.14, 0, 1e21, Infinity, Number.NaN]) {
      const log = createLogger('computeMatches').withDraw(bad as number);
      log.info('line');
    }
    expect(logs).toEqual(Array.from({ length: 6 }, () => '[computeMatches] line'));
  });

  it('ignores a missing draw', () => {
    const log = createLogger('sendNotifications').withDraw(undefined).withDraw(null);
    log.info('line');
    expect(logs[0]).toBe('[sendNotifications] line');
  });
});
