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
    expect(log.prefix()).toBe('[sendNotifications]');
    log.setDraw(Number.NaN);
    expect(log.prefix()).toBe('[sendNotifications]');
    log.setDraw(4000);
    log.setDraw(null);
    expect(log.prefix()).toBe('[sendNotifications]');
  });
});
