/**
 * The Sentry envelope, shared by the app and the Edge Functions (#326).
 *
 * Both runtimes report errors by speaking Sentry's envelope protocol over fetch, and
 * both grew their own copy of the DSN parse, the event shape and the envelope framing.
 * The copies drifted: one sent `stacktrace: { frames: [] }` while the other omitted the
 * field, so the edge events claimed a stack they did not have. Error reporting is what
 * you read after something has already gone wrong, so it cannot be the part that
 * disagrees with itself.
 *
 * Everything here is pure: no platform API, no environment, no transport. Each runtime
 * keeps its own thin transport (the app fires and forgets, an Edge Function awaits and
 * reports its own failure to the console) and imports this for the payload.
 *
 * `logger` is required rather than defaulted: the only legitimate difference between the
 * two events is which side sent them, and making it an argument keeps that difference
 * visible at both call sites instead of hiding in a copy.
 */

export interface TelemetryContext {
  tags?: Record<string, string | number | null | undefined>;
  extra?: Record<string, unknown>;
  level?: 'error' | 'warning' | 'fatal';
}

export interface DsnTarget {
  url: string;
  publicKey: string;
}

export interface EventOptions {
  now?: number;
  id?: string;
  environment?: string;
  release?: string;
  platform?: string;
  /** Who sent the event: 'app' or 'edge-function'. */
  logger: string;
  /** Edge Functions set this to the function name. */
  serverName?: string;
}

/** The pieces of a DSN the envelope needs, or null when it cannot be used. */
export function parseDsn(dsn: string | undefined | null): DsnTarget | null {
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
export function buildSentryEvent(
  error: unknown,
  context: TelemetryContext = {},
  options: EventOptions = { logger: 'app' },
): Record<string, unknown> {
  const parts = errorParts(error);
  const tags: Record<string, string> = {};
  for (const [key, value] of Object.entries(context.tags ?? {})) {
    if (value === null || value === undefined) continue;
    tags[key] = String(value);
  }
  // The stack rides in `extra`: without real frames a `stacktrace` renders worse than
  // nothing, and the string is the useful part. Both copies of this paid for that
  // lesson separately, which is why it lives here now.
  const extra = { ...(context.extra ?? {}) };
  if (error instanceof Error && error.stack) extra.stack = error.stack;
  return {
    event_id: options.id ?? eventId(),
    timestamp: (options.now ?? Date.now()) / 1000,
    platform: options.platform ?? 'javascript',
    level: context.level ?? 'error',
    environment: options.environment ?? 'production',
    ...(options.release ? { release: options.release } : {}),
    ...(options.serverName ? { server_name: options.serverName } : {}),
    logger: options.logger,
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

/** The headers both transports send. Only the client name differs. */
export function envelopeHeaders(publicKey: string, client: string): Record<string, string> {
  return {
    'Content-Type': 'application/x-sentry-envelope',
    'X-Sentry-Auth': `Sentry sentry_version=7, sentry_client=${client}, sentry_key=${publicKey}`,
  };
}
