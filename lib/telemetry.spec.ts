import { buildEnvelope, buildEvent, createTelemetry, eventId, parseDsn } from './telemetry';

describe('telemetry', () => {
  const dsn = 'https://abc123@o1.ingest.us.sentry.io/42';

  it('turns a DSN into the envelope endpoint and refuses a broken one', () => {
    expect(parseDsn(dsn)).toEqual({ url: 'https://o1.ingest.us.sentry.io/api/42/envelope/', publicKey: 'abc123' });
    expect(parseDsn(undefined)).toBeNull();
    expect(parseDsn('nonsense')).toBeNull();
    expect(parseDsn('https://o1.ingest.us.sentry.io/42')).toBeNull();
  });

  it('makes a 32 character event id', () => {
    expect(eventId()).toMatch(/^[0-9a-f]{32}$/);
    expect(eventId()).not.toBe(eventId());
  });

  it('builds an event with the error and the tags', () => {
    const event = buildEvent(new Error('boom'), { tags: { screen: 'profile', draw: 3999, skip: null } }, {
      now: 1_700_000_000_000,
      id: 'a'.repeat(32),
    });
    expect(event.event_id).toBe('a'.repeat(32));
    expect(event.timestamp).toBe(1_700_000_000);
    expect(event.tags).toEqual({ screen: 'profile', draw: '3999' });
    expect((event.exception as { values: { value: string }[] }).values[0].value).toBe('boom');
  });

  it('carries the stack in extra rather than an empty stacktrace', () => {
    const event = buildEvent(new Error('boom'), {}, { id: 'e'.repeat(32) });
    expect((event.extra as { stack?: string }).stack).toContain('boom');
    expect((event.exception as { values: Record<string, unknown>[] }).values[0]).not.toHaveProperty('stacktrace');
  });

  it('writes a three line envelope', () => {
    const event = buildEvent(new Error('x'), {}, { id: 'd'.repeat(32), now: 0 });
    const lines = buildEnvelope(event).trimEnd().split('\n');
    expect(lines).toHaveLength(3);
    expect(JSON.parse(lines[1])).toEqual({ type: 'event', content_type: 'application/json' });
  });

  it('posts when a DSN is set and does nothing without one', () => {
    const calls: unknown[] = [];
    const withDsn = createTelemetry({
      dsn,
      fetchImpl: (async (url: string) => {
        calls.push(url);
        return new Response('', { status: 200 });
      }) as unknown as typeof fetch,
    });
    expect(withDsn.enabled).toBe(true);
    withDsn.captureError(new Error('boom'));
    expect(calls).toHaveLength(1);

    const without = createTelemetry({ fetchImpl: (async () => new Response('')) as unknown as typeof fetch });
    expect(without.enabled).toBe(false);
    without.captureError(new Error('boom'));
    expect(calls).toHaveLength(1);
  });

  it('never throws when reporting fails', () => {
    const throwing = createTelemetry({
      dsn,
      fetchImpl: (() => {
        throw new Error('no network');
      }) as unknown as typeof fetch,
    });
    expect(() => throwing.captureError(new Error('boom'))).not.toThrow();
  });
});
