import { buildEnvelope, buildEvent, createTelemetry, parseDsn } from './telemetry.ts';

// The capture path is one HTTP POST, so the tests check the three things that can be
// wrong: the DSN parse, the event shape, and that nothing happens without a DSN.
describe('telemetry', () => {
  const dsn = 'https://abc123@o1.ingest.us.sentry.io/42';

  it('turns a DSN into the envelope endpoint', () => {
    expect(parseDsn(dsn)).toEqual({
      url: 'https://o1.ingest.us.sentry.io/api/42/envelope/',
      publicKey: 'abc123',
    });
  });

  it('refuses a DSN with no key or no project', () => {
    expect(parseDsn(undefined)).toBeNull();
    expect(parseDsn('')).toBeNull();
    expect(parseDsn('not a url')).toBeNull();
    expect(parseDsn('https://o1.ingest.us.sentry.io/42')).toBeNull();
    expect(parseDsn('https://abc123@o1.ingest.us.sentry.io/')).toBeNull();
  });

  it('builds an event carrying the error, the tags and the environment', () => {
    const event = buildEvent(new TypeError('boom'), { tags: { function: 'computeMatches', draw: 3999, skipped: null } }, {
      now: 1_700_000_000_000,
      id: 'a'.repeat(32),
      environment: 'production',
      serverName: 'fetchDrawResults',
    });
    expect(event.event_id).toBe('a'.repeat(32));
    expect(event.timestamp).toBe(1_700_000_000);
    expect(event.platform).toBe('javascript');
    expect(event.level).toBe('error');
    expect(event.server_name).toBe('fetchDrawResults');
    expect(event.tags).toEqual({ function: 'computeMatches', draw: '3999' });
    const exception = event.exception as { values: { type: string; value: string }[] };
    expect(exception.values[0]).toMatchObject({ type: 'TypeError', value: 'boom' });
  });

  it('handles a thrown value that is not an Error', () => {
    const asString = buildEvent('plain failure', {}, { id: 'b'.repeat(32) });
    expect((asString.exception as { values: { value: string }[] }).values[0].value).toBe('plain failure');
    const asObject = buildEvent({ code: 42 }, {}, { id: 'c'.repeat(32) });
    expect((asObject.exception as { values: { value: string }[] }).values[0].value).toBe('{"code":42}');
  });

  it('carries the stack in extra rather than an empty stacktrace', () => {
    const error = new Error('boom');
    const event = buildEvent(error, {}, { id: 'e'.repeat(32) });
    expect((event.extra as { stack?: string }).stack).toContain('boom');
    expect((event.exception as { values: Record<string, unknown>[] }).values[0]).not.toHaveProperty('stacktrace');
  });

  it('writes an envelope with a header, an item header and the event', () => {
    const event = buildEvent(new Error('x'), {}, { id: 'd'.repeat(32), now: 0 });
    const lines = buildEnvelope(event).trimEnd().split('\n');
    expect(lines).toHaveLength(3);
    expect(JSON.parse(lines[0]).event_id).toBe('d'.repeat(32));
    expect(JSON.parse(lines[1])).toEqual({ type: 'event', content_type: 'application/json' });
    expect(JSON.parse(lines[2]).event_id).toBe('d'.repeat(32));
  });

  it('posts the event when a DSN is set', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const telemetry = createTelemetry({
      dsn,
      fetchImpl: (async (url: string, init: RequestInit) => {
        calls.push({ url, init });
        return new Response('', { status: 200 });
      }) as unknown as typeof fetch,
    });
    expect(telemetry.enabled).toBe(true);
    await telemetry.captureError(new Error('boom'), { tags: { draw: 3999 } });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://o1.ingest.us.sentry.io/api/42/envelope/');
    expect((calls[0].init.headers as Record<string, string>)['X-Sentry-Auth']).toContain('sentry_key=abc123');
    expect(String(calls[0].init.body)).toContain('boom');
  });

  it('does nothing at all without a DSN', async () => {
    let called = false;
    const telemetry = createTelemetry({
      fetchImpl: (async () => {
        called = true;
        return new Response('', { status: 200 });
      }) as unknown as typeof fetch,
    });
    expect(telemetry.enabled).toBe(false);
    await telemetry.captureError(new Error('boom'));
    expect(called).toBe(false);
  });

  it('swallows a reporting failure instead of failing the request', async () => {
    const errors: unknown[] = [];
    const original = console.error;
    console.error = (...args: unknown[]) => errors.push(args);
    try {
      const telemetry = createTelemetry({
        dsn,
        fetchImpl: (async () => {
          throw new Error('network down');
        }) as unknown as typeof fetch,
      });
      await expect(telemetry.captureError(new Error('boom'))).resolves.toBeUndefined();
      expect(errors).toHaveLength(1);
    } finally {
      console.error = original;
    }
  });
});
