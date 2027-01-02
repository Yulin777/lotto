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
 *
 * The payload lives in lib/telemetryEnvelope.ts, shared with the app (#326). This file
 * is the edge transport: it awaits the POST and reports its own failure to the console,
 * because a request that survived its error matters more than the report about it.
 *
 * Inert without SENTRY_DSN: no DSN means no network call and no throw, so tests, local
 * runs and CI behave exactly as before.
 */
import {
  buildEnvelope,
  buildSentryEvent,
  envelopeHeaders,
  eventId,
  parseDsn,
  type TelemetryContext,
} from '../../../lib/telemetryEnvelope.ts';

export { buildEnvelope, eventId, parseDsn };
export type { TelemetryContext };

export interface Telemetry {
  readonly enabled: boolean;
  /** Report an error. Never throws: reporting must not be the reason a request dies. */
  captureError: (error: unknown, context?: TelemetryContext) => Promise<void>;
}

/** The edge event: the shared shape, tagged with the edge logger. */
export function buildEvent(
  error: unknown,
  context: TelemetryContext = {},
  options: { now?: number; id?: string; environment?: string; release?: string; serverName?: string } = {},
): Record<string, unknown> {
  return buildSentryEvent(error, context, { ...options, logger: 'edge-function' });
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
          headers: envelopeHeaders(target.publicKey, 'lotto-edge/1'),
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

/**
 * The telemetry for a function, built once per isolate from the environment.
 *
 * `env` is required rather than defaulted to `Deno.env.get`: this module is imported by
 * lib/telemetryParity.spec.ts so the two payloads can be compared, and a bare `Deno`
 * reference here would pull the Deno global into the app's typecheck, where it does not
 * exist. Each function's index.ts passes its own reader, so the reference stays in files
 * the app never compiles (#326 review).
 */
export function functionTelemetry(scope: string, env: (key: string) => string | undefined): Telemetry {
  return createTelemetry({
    dsn: env('SENTRY_DSN'),
    environment: env('SENTRY_ENVIRONMENT') ?? 'production',
    release: env('SENTRY_RELEASE'),
    serverName: scope,
  });
}
