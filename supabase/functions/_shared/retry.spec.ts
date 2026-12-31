import { isRetryableStatus, withRetry } from './retry';

describe('withRetry (#136)', () => {
  const noSleep = () => Promise.resolve();

  it('returns the first answer without retrying', async () => {
    const attempt = jest.fn().mockResolvedValue({ retry: false, value: 'ok' });
    const result = await withRetry(attempt, { sleep: noSleep });
    expect(result).toEqual({ attempts: 1, value: 'ok' });
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it('retries a retryable failure and reports the attempt that worked', async () => {
    const attempt = jest
      .fn()
      .mockResolvedValueOnce({ retry: true })
      .mockResolvedValueOnce({ retry: false, value: 'second' });
    const result = await withRetry(attempt, { sleep: noSleep });
    expect(result).toEqual({ attempts: 2, value: 'second' });
  });

  it('treats a thrown error as retryable', async () => {
    const attempt = jest
      .fn()
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValueOnce({ retry: false, value: 'recovered' });
    const result = await withRetry(attempt, { sleep: noSleep });
    expect(result).toEqual({ attempts: 2, value: 'recovered' });
  });

  it('gives up after the configured attempts and returns null', async () => {
    const attempt = jest.fn().mockResolvedValue({ retry: true });
    const result = await withRetry(attempt, { attempts: 3, sleep: noSleep });
    expect(result).toEqual({ attempts: 3, value: null });
    expect(attempt).toHaveBeenCalledTimes(3);
  });

  it('backs off further before each attempt', async () => {
    const sleeps: number[] = [];
    const attempt = jest.fn().mockResolvedValue({ retry: true });
    await withRetry(attempt, { attempts: 3, backoffMs: 100, sleep: async (ms) => void sleeps.push(ms) });
    expect(sleeps).toEqual([100, 200]);
  });
});

describe('isRetryableStatus (#136)', () => {
  it('retries a rate limit and a server error', () => {
    expect(isRetryableStatus(429)).toBe(true);
    expect(isRetryableStatus(500)).toBe(true);
    expect(isRetryableStatus(503)).toBe(true);
  });

  it('does not retry a rejected request', () => {
    expect(isRetryableStatus(400)).toBe(false);
    expect(isRetryableStatus(401)).toBe(false);
    expect(isRetryableStatus(404)).toBe(false);
  });
});
