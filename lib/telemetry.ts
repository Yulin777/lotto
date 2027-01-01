/**
 * Error reporting for the app (#40).
 *
 * Production failures - a sync that 401s, an auth flow that dead-ends, a screen that
 * throws - were only console output, so nobody saw them. This posts them to Sentry.
 *
 * No SDK: the app ships to web, iOS and Android from one bundle, and the Sentry
 * React Native SDK wants a config plugin, a Metro plugin and a native build to be
 * worth anything. What #40 needs is the errors themselves, so this speaks Sentry's
 * envelope protocol over fetch, which behaves the same on all three platforms and
 * keeps the dependency list unchanged.
 *
 * Inert without EXPO_PUBLIC_SENTRY_DSN: no DSN means no network call, so tests,
 * local runs and CI behave exactly as before.
 */

export interface TelemetryContext {
  tags?: Record<string, string | number | null | undefined>;
  extra?: Record<string, unknown>;
  level?: 'error' | 'warning' | 'fatal';
}

export interface Telemetry {
  readonly enabled: boolean;
  captureError: (error: unknown, context?: TelemetryContext) => void;
}

/** The pieces of a DSN the envelope needs, or null when it cannot be used. */
export function parseDsn(dsn: string | undefined | null): { url: string; publicKey: string } | null {
  if (!dsn) return null;
  try {
    const parsed = new URL(dsn);
    const publicKey = parsed.username;
    const projectId = parsed.pathname.replace(/^\//, '');
    if (!publicKey || !projectId) return null;
    return { url: `${parsed.protocol}//${parsed.host}/api/${projectId}/envelope/`, publicKey };
  } catch {
    return null;
  }
}

/** 32 hex characters. `crypto` is not everywhere in React Native, so fall back. */
export function eventId(): string {
  const globalCrypto = typeof globalThis.crypto !== 'undefined' ? globalThis.crypto : undefined;
  if (globalCrypto && typeof globalCrypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    globalCrypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
}

function errorParts(error: unknown): { type: string; value: string } {
  if (error instanceof Error) return { type: error.name || 'Error', value: error.message || String(error) };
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
  options: { now?: number; id?: string; environment?: string; release?: string; platform?: string } = {},
): Record<string, unknown> {
  const parts = errorParts(error);
  const tags: Record<string, string> = {};
  for (const [key, value] of Object.entries(context.tags ?? {})) {
    if (value === null || value === undefined) continue;
    tags[key] = String(value);
  }
  // The stack rides in `extra`: without real frames a `stacktrace` renders worse
  // than nothing, and the string is the useful part.
  const extra = { ...(context.extra ?? {}) };
  if (error instanceof Error && error.stack) extra.stack = error.stack;
  return {
    event_id: options.id ?? eventId(),
    timestamp: (options.now ?? Date.now()) / 1000,
    platform: options.platform ?? 'javascript',
    level: context.level ?? 'error',
    environment: options.environment ?? 'production',
    ...(options.release ? { release: options.release } : {}),
    logger: 'app',
    tags,
    ...(Object.keys(extra).length > 0 ? { extra } : {}),
    exception: { values: [{ type: parts.type, value: parts.value }] },
  };
}

/** The envelope: a header line, an item header line, then the event. */
export function buildEnvelope(event: Record<string, unknown>): string {
  return `${JSON.stringify({ event_id: event.event_id, sent_at: new Date().toISOString() })}\n${JSON.stringify({
    type: 'event',
    content_type: 'application/json',
  })}\n${JSON.stringify(event)}\n`;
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
          headers: {
            'Content-Type': 'application/x-sentry-envelope',
            'X-Sentry-Auth': `Sentry sentry_version=7, sentry_client=lotto-app/1, sentry_key=${target.publicKey}`,
          },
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
