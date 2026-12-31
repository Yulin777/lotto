import { runPrecomputeAnalyticsWithRetry } from './runPrecomputeAnalytics';

// The retry wrapper takes the compute step as an argument so the failure handling can
// be tested without a live database (#100).
const client = {} as never;

describe('runPrecomputeAnalyticsWithRetry', () => {
  it('reports success on the first attempt and does not retry', async () => {
    const run = jest.fn().mockResolvedValue({ computed: 20 });

    const outcome = await runPrecomputeAnalyticsWithRetry(client, run);

    expect(outcome).toEqual({ ok: true, attempts: 1 });
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('retries once and reports success when the second attempt works', async () => {
    const run = jest
      .fn()
      .mockRejectedValueOnce(new Error('analytics_cache upsert failed'))
      .mockResolvedValueOnce({ computed: 20 });
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    const outcome = await runPrecomputeAnalyticsWithRetry(client, run);

    expect(outcome).toEqual({ ok: true, attempts: 2 });
    expect(run).toHaveBeenCalledTimes(2);
    expect(consoleError).toHaveBeenCalledWith(
      '[precomputeAnalytics] attempt 1/2 failed:',
      expect.any(Error),
    );
    consoleError.mockRestore();
  });

  it('reports a failure with the last error after both attempts fail', async () => {
    const run = jest
      .fn()
      .mockRejectedValueOnce(new Error('first failure'))
      .mockRejectedValueOnce(new Error('second failure'));
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    const outcome = await runPrecomputeAnalyticsWithRetry(client, run);

    expect(outcome).toEqual({ ok: false, attempts: 2, error: 'second failure' });
    consoleError.mockRestore();
  });

  it('stringifies a non-Error rejection', async () => {
    const run = jest.fn().mockRejectedValue('boom');
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    const outcome = await runPrecomputeAnalyticsWithRetry(client, run);

    expect(outcome).toEqual({ ok: false, attempts: 2, error: 'boom' });
    consoleError.mockRestore();
  });

  it('waits between attempts instead of retrying straight into the same failure', async () => {
    const run = jest.fn().mockRejectedValueOnce(new Error('first failure')).mockResolvedValueOnce(undefined);
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const waits: number[] = [];

    const outcome = await runPrecomputeAnalyticsWithRetry(client, run, 2, async (ms) => {
      waits.push(ms);
    });

    expect(outcome).toEqual({ ok: true, attempts: 2 });
    expect(waits).toEqual([500]);
    consoleError.mockRestore();
  });

  it('does not wait after the last attempt', async () => {
    const run = jest.fn().mockRejectedValue(new Error('always'));
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const waits: number[] = [];

    await runPrecomputeAnalyticsWithRetry(client, run, 2, async (ms) => {
      waits.push(ms);
    });

    expect(waits).toEqual([500]);
    consoleError.mockRestore();
  });
});
