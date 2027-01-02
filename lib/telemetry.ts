/**
 * Error reporting for the app (#40).
 *
 * Production failures - a sync that 401s, an auth flow that dead-ends, a screen that
 * throws - were only console output, so nobody saw them. This posts them to Sentry.
 *
 * No SDK: the app ships to web, iOS and Android from one bundle, and the Sentry React
 * Native SDK wants a config plugin, a Metro plugin and a native build to be worth
 * anything. What #40 needs is the errors themselves, so this speaks Sentry's envelope
 * protocol over fetch, which behaves the same on all three platforms and keeps the
 * dependency list unchanged.
 *
 * The payload itself lives in lib/telemetryEnvelope.ts, shared with the Edge Functions
 * (#326). This file is the app's transport: fire and forget, so a report never delays or
 * fails the UI path it came from.
 *
 * Inert without EXPO_PUBLIC_SENTRY_DSN: no DSN means no network call, so tests, local
 * runs and CI behave exactly as before.
 */
import {
  buildEnvelope,
  buildSentryEvent,
  envelopeHeaders,
  eventId,
  parseDsn,
  type TelemetryContext,
} from './telemetryEnvelope';

export { buildEnvelope, eventId, parseDsn };
export type { TelemetryContext };

export interface Telemetry {
  readonly enabled: boolean;
  captureError: (error: unknown, context?: TelemetryContext) => void;
}

/** The app's event: the shared shape, tagged with the app's logger. */
export function buildEvent(
  error: unknown,
  context: TelemetryContext = {},
  options: { now?: number; id?: string; environment?: string; release?: string; platform?: string } = {},
): Record<string, unknown> {
  return buildSentryEvent(error, context, { ...options, logger: 'app' });
}

export function createTelemetry(
  options: { dsn?: string | null; environment?: string; release?: string; fetchImpl?: typeof fetch } = {},
): Telemetry {
  const target = parseDsn(options.dsn);
  const doFetch = options.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined);
  return {
    enabled: target !== null && doFetch !== undefined,
    captureError(error, context) {
      if (!target || !doFetch) return;
      try {
        const event = buildEvent(error, context, {
          environment: options.environment,
          release: options.release,
        });
        // Fire and forget: a report must never delay or fail the UI path it came from.
        void doFetch(target.url, {
          method: 'POST',
          headers: envelopeHeaders(target.publicKey, 'lotto-app/1'),
          body: buildEnvelope(event),
        }).catch(() => undefined);
      } catch {
        // Reporting must never throw into the caller.
      }
    },
  };
}

/** The app-wide telemetry, built from the public env the build already inlines. */
export const telemetry = createTelemetry({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
  environment: process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT ?? 'production',
  release: process.env.EXPO_PUBLIC_SENTRY_RELEASE,
});

export const captureError = telemetry.captureError;
