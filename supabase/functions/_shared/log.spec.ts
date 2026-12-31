import { createLogger } from './log';

describe('createLogger (#99)', () => {
  let logs: string[];
  let errors: string[];
  beforeEach(() => {
    logs = [];
    errors = [];
    jest.spyOn(console, 'log').mockImplementation((...args: unknown[]) => void logs.push(String(args[0])));
    jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => void errors.push(String(args[0])));
  });
  afterEach(() => jest.restoreAllMocks());

  it('names the function before the draw is known', () => {
    const log = createLogger('fetchDrawResults');
    log.info('start');
    expect(logs[0]).toBe('[fetchDrawResults] start');
  });

  it('carries the draw on every line once it is set', () => {
    const log = createLogger('computeMatches');
    log.setDraw(3999);
    log.info('start');
    log.error('failed');
    expect(logs[0]).toBe('[computeMatches draw=3999] start');
    expect(errors[0]).toBe('[computeMatches draw=3999] failed');
  });

  it('ignores a missing or unusable draw number', () => {
    const log = createLogger('sendNotifications');
    log.setDraw(undefined);
    log.info('one');
    log.setDraw(Number.NaN);
    log.info('two');
    log.setDraw(4000);
    log.setDraw(null);
    log.info('three');
    expect(logs).toEqual(['[sendNotifications] one', '[sendNotifications] two', '[sendNotifications] three']);
  });

  it('refuses a number that is not a positive integer', () => {
    // A malformed request must not stamp the stream with a draw a filter can match.
    const log = createLogger('computeMatches');
    for (const bad of [-5, 3.14, 0, 1e21, Infinity]) {
      log.setDraw(bad as number);
      log.info(`after ${bad}`);
    }
    expect(logs.every((line) => line.startsWith('[computeMatches] after'))).toBe(true);
  });

  it('keeps a per-item failure at warn level so it does not inflate error rates', () => {
    const warns: string[] = [];
    jest.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => void warns.push(String(args[0])));
    const log = createLogger('computeMatches');
    log.setDraw(3999);
    log.warn('Compute failed for set abc');
    expect(warns[0]).toBe('[computeMatches draw=3999] Compute failed for set abc');
    expect(errors).toEqual([]);
  });
});
