import { createTelemetry as createAppTelemetry } from './telemetry';
import { createTelemetry as createEdgeTelemetry } from '../supabase/functions/_shared/telemetry.ts';

/**
 * The app and the Edge Functions used to carry a copy each of the Sentry payload, and the
 * copies drifted (#326): one sent `stacktrace: { frames: [] }`, the other omitted the
 * field. This spec is the proof that they cannot drift again: same DSN, same error, same
 * context, one envelope, differing only where they are meant to.
 */
const DSN = 'https://abc123@o1.ingest.us.sentry.io/42';

type Sent = { url: string; body: string; headers: Record<string, string> };

async function capture(run: (fetchImpl: typeof fetch) => Promise<void> | void): Promise<Sent> {
  const sent: Sent[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    sent.push({
      url: String(url),
      body: String(init.body),
      headers: init.headers as Record<string, string>,
    });
    return new Response('{}', { status: 200 });
  }) as unknown as typeof fetch;

  await run(fetchImpl);
  expect(sent).toHaveLength(1);
  return sent[0];
}

/** The parts of an envelope that are allowed to differ between two runs. */
function normalize(sent: Sent) {
  const [headerLine, itemLine, eventLine] = sent.body.trim().split('\n');
  const header = JSON.parse(headerLine) as Record<string, unknown>;
  delete header.event_id;
  delete header.sent_at;
  const event = JSON.parse(eventLine) as Record<string, unknown>;
  delete event.event_id;
  delete event.timestamp;
  delete event.logger;
  return { header, item: JSON.parse(itemLine), event };
}

describe('the app and the edge send the same envelope (#326)', () => {
  it('produces an identical payload for the same error and context', async () => {
    const error = new Error('relay html parse failed');
    const context = { tags: { draw: 4001, function: 'fetchDrawResults' }, extra: { attempt: 2 } };

    const appSent = await capture((fetchImpl) =>
      createAppTelemetry({ dsn: DSN, environment: 'production', release: 'r1', fetchImpl }).captureError(
        error,
        context,
      ),
    );
    const edgeSent = await capture((fetchImpl) =>
      createEdgeTelemetry({ dsn: DSN, environment: 'production', release: 'r1', fetchImpl }).captureError(
        error,
        context,
      ),
    );

    expect(normalize(edgeSent)).toEqual(normalize(appSent));
    expect(edgeSent.url).toBe(appSent.url);
  });

  it('names the sender, and nothing else, in the two differences it keeps', async () => {
    const error = new Error('boom');
    const appSent = await capture((fetchImpl) =>
      createAppTelemetry({ dsn: DSN, fetchImpl }).captureError(error),
    );
    const edgeSent = await capture((fetchImpl) =>
      createEdgeTelemetry({ dsn: DSN, fetchImpl }).captureError(error),
    );

    const appEvent = JSON.parse(appSent.body.trim().split('\n')[2]) as Record<string, unknown>;
    const edgeEvent = JSON.parse(edgeSent.body.trim().split('\n')[2]) as Record<string, unknown>;
    expect(appEvent.logger).toBe('app');
    expect(edgeEvent.logger).toBe('edge-function');

    expect(appSent.headers['X-Sentry-Auth']).toContain('sentry_client=lotto-app/1');
    expect(edgeSent.headers['X-Sentry-Auth']).toContain('sentry_client=lotto-edge/1');
    expect(appSent.headers['Content-Type']).toBe(edgeSent.headers['Content-Type']);
  });

  it('puts the stack in extra on both sides, never an empty stacktrace', async () => {
    const error = new Error('with a stack');
    for (const sent of [
      await capture((fetchImpl) => createAppTelemetry({ dsn: DSN, fetchImpl }).captureError(error)),
      await capture((fetchImpl) => createEdgeTelemetry({ dsn: DSN, fetchImpl }).captureError(error)),
    ]) {
      const event = JSON.parse(sent.body.trim().split('\n')[2]) as Record<string, unknown>;
      expect(event.stacktrace).toBeUndefined();
      expect((event.extra as Record<string, unknown>).stack).toContain('with a stack');
    }
  });
});
