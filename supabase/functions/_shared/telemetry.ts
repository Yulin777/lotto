/**
 * Error reporting for the Edge Functions (#40).
 *
 * Before this, a failure that a request survived - the fire-and-forget
 * `computeMatches` invoke in fetchDrawResults is the one that bit us - existed only
 * as a console line in a log nobody was watching. Sentry turns it into an event with
 * the draw number and the function name on it.
 *
 * No SDK: the functions deploy with `deno check` and no import map, and the Sentry
 * Deno SDK would add a dependency to every function bundle for what is one HTTP POST.
 * This speaks the envelope protocol directly, which is all the capture path needs.
 *
 * Inert without SENTRY_DSN: no DSN means no network call and no throw, so tests, local
 * runs and CI behave exactly as before.
 */

export interface TelemetryContext {
  /** Extra key/value pairs shown on the event, such as the draw number. */
  tags?: Record<string, string | number | null | undefined>;
  /** Free-form context, shown as "extra" in Sentry. */
  extra?: Record<string, unknown>;
  level?: 'error' | 'warning' | 'fatal';
}

export interface Telemetry {
  readonly enabled: boolean;
  /** Report an error. Never throws: reporting must not be the reason a request dies. */
  captureError: (error: unknown, context?: TelemetryContext) => Promise<void>;
}

/** The pieces of a DSN the envelope needs, or null when it cannot be used. */
export function parseDsn(dsn: string | undefined | null): { url: string; publicKey: string } | null {
  if (!dsn) return null;
  try {
    const parsed = new URL(dsn);
    const publicKey = parsed.username;
    const projectId = parsed.pathname.replace(/^\//, '');
    if (!publicKey || !projectId) return null;
    // The envelope endpoint sits under the same host as the DSN's ingest host.
    return { url: `${parsed.protocol}//${parsed.host}/api/${projectId}/envelope/`, publicKey };
  } catch {
    return null;
  }
}

/** A Sentry event id: 32 hex characters, no dashes. */
export function eventId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function errorParts(error: unknown): { type: string; value: string } {
  if (error instanceof Error) {
    return { type: error.name || 'Error', value: error.message || String(error) };
  }
  if (typeof error === 'string') return { type: 'Error', value: error };
  try {
    return { type: 'Error', value: JSON.stringify(error) };
  } catch {
    return { type: 'Error', value: String(error) };
  }
}

/** The JSON event body of the envelope. Pure, so the shape is testable. */
export function buildEvent(
  error: unknown,
  context: TelemetryContext = {},
  options: { now?: number; id?: string; environment?: string; release?: string; serverName?: string } = {},
): Record<string, unknown> {
  const parts = errorParts(error);
  const tags: Record<string, string> = {};
  for (const [key, value] of Object.entries(context.tags ?? {})) {
    if (value === null || value === undefined) continue;
    tags[key] = String(value);
  }
  // The stack goes in `extra` rather than a `stacktrace`: Sentry only reads a
  // stacktrace when it has real frames, and an empty `frames: []` renders worse than
  // no stack at all. Deno's stack string is still the most useful thing on the event.
  const extra = { ...(context.extra ?? {}) };
  if (error instanceof Error && error.stack) extra.stack = error.stack;
  return {
    event_id: options.id ?? eventId(),
    timestamp: (options.now ?? Date.now()) / 1000,
    platform: 'javascript',
    level: context.level ?? 'error',
    environment: options.environment ?? 'production',
    ...(options.release ? { release: options.release } : {}),
    ...(options.serverName ? { server_name: options.serverName } : {}),
    logger: 'edge-function',
    tags,
    ...(Object.keys(extra).length > 0 ? { extra } : {}),
    exception: { values: [{ type: parts.type, value: parts.value }] },
  };
}

/** The envelope: a header line, an item header line, then the event. */
export function buildEnvelope(event: Record<string, unknown>): string {
  const header = JSON.stringify({ event_id: event.event_id, sent_at: new Date().toISOString() });
  const item = JSON.stringify({ type: 'event', content_type: 'application/json' });
  return `${header}\n${item}\n${JSON.stringify(event)}\n`;
}

export function createTelemetry(
  options: { dsn?: string | null; environment?: string; release?: string; serverName?: string; fetchImpl?: typeof fetch } = {},
): Telemetry {
  const target = parseDsn(options.dsn);
  const doFetch = options.fetchImpl ?? fetch;
  return {
    enabled: target !== null,
    async captureError(error, context) {
      if (!target) return;
      try {
        const event = buildEvent(error, context, {
          environment: options.environment,
          release: options.release,
          serverName: options.serverName,
        });
        await doFetch(target.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-sentry-envelope',
            'X-Sentry-Auth': `Sentry sentry_version=7, sentry_client=lotto-edge/1, sentry_key=${target.publicKey}`,
          },
          body: buildEnvelope(event),
        });
      } catch (reportingError) {
        // Reporting failed. Say so on the console and carry on: the request this
        // error came from is more important than the report about it.
        console.error('[telemetry] could not report the error:', reportingError);
      }
    },
  };
}

/** The telemetry for a function, built once per isolate from the environment. */
export function functionTelemetry(scope: string, env: (key: string) => string | undefined = (k) => Deno.env.get(k)): Telemetry {
  return createTelemetry({
    dsn: env('SENTRY_DSN'),
    environment: env('SENTRY_ENVIRONMENT') ?? 'production',
    release: env('SENTRY_RELEASE'),
    serverName: scope,
  });
}
