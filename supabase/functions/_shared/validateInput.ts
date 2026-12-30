// Input checks for privileged Edge Functions (#45).
// drawNumber / offset used to be type-checked only, so 1.5 or -3 passed; a body
// that was not JSON became a 500; relay HTML had no size limit.

/** Positive whole number, e.g. a draw number. */
export function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

/** Zero or a positive whole number, e.g. a pagination offset. */
export function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

/**
 * Reads a JSON object body. Returns null when the body is missing, not JSON,
 * or not an object, so callers can answer 400 instead of throwing a 500.
 */
export async function readJsonObject(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const value = await req.json();
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    return value as Record<string, unknown>;
  } catch {
    return null;
  }
}

// Largest relay body accepted by fetchDrawResults. The Pais archive page is
// about 0.6 MB today; 5 MB leaves room to grow while blocking huge uploads.
export const MAX_RELAY_BODY_BYTES = 5 * 1024 * 1024;

/**
 * Reads an optional JSON object body with a size cap.
 * - empty body: {} (scheduled calls send no body)
 * - too large: 'too_large'
 * - invalid JSON: null
 */
export async function readOptionalJsonObject(
  req: Request,
  maxBytes = MAX_RELAY_BODY_BYTES,
): Promise<Record<string, unknown> | null | 'too_large'> {
  const declared = Number(req.headers.get('content-length') ?? '0');
  if (Number.isFinite(declared) && declared > maxBytes) return 'too_large';
  const text = await req.text().catch(() => '');
  if (new TextEncoder().encode(text).byteLength > maxBytes) return 'too_large';
  if (text.trim() === '') return {};
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    return value as Record<string, unknown>;
  } catch {
    return null;
  }
}
