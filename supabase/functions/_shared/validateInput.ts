// Input checks for privileged Edge Functions (#45).
// drawNumber / offset used to be type-checked only, so 1.5 or -3 passed; a body
// that was not JSON became a 500; relay HTML had no size limit.

/** Largest draw number accepted. Well above any real draw number. */
export const MAX_DRAW_NUMBER = 100_000;
/** Largest pagination offset accepted. */
export const MAX_OFFSET = 10_000_000;
/** Largest JSON body accepted by computeMatches, sendNotifications and validateIap. */
export const MAX_JSON_BODY_BYTES = 64 * 1024;
/** Largest store receipt string accepted by validateIap. */
export const MAX_RECEIPT_CHARS = 20_000;

/** Positive whole number up to MAX_DRAW_NUMBER, e.g. a draw number. */
export function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= MAX_DRAW_NUMBER;
}

/** Zero or a positive whole number up to MAX_OFFSET, e.g. a pagination offset. */
export function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= MAX_OFFSET;
}

/**
 * Reads the body as a stream and stops as soon as it passes maxBytes, so a
 * huge or chunked body is never fully buffered. Returns null when too large.
 */
export async function readBodyTextCapped(req: Request, maxBytes: number): Promise<string | null> {
  const declared = Number(req.headers.get('content-length') ?? '0');
  if (Number.isFinite(declared) && declared > maxBytes) return null;
  if (!req.body) return '';
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    all.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder().decode(all);
}

function parseObject(text: string): Record<string, unknown> | null {
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    return value as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Reads a JSON object body, capped at MAX_JSON_BODY_BYTES.
 * Returns null when the body is missing, not JSON, not an object, or too
 * large, so callers can answer 400 instead of throwing a 500.
 */
export async function readJsonObject(
  req: Request,
  maxBytes = MAX_JSON_BODY_BYTES,
): Promise<Record<string, unknown> | null> {
  const text = await readBodyTextCapped(req, maxBytes).catch(() => null);
  if (text === null) return null;
  return parseObject(text);
}

// Largest relay body accepted by fetchDrawResults. The Pais archive page is
// about 0.6 MB today; 5 MB leaves room to grow while blocking huge uploads.
export const MAX_RELAY_BODY_BYTES = 5 * 1024 * 1024;

/**
 * Reads an optional JSON object body with a size cap, read as a stream.
 * - empty body: {} (scheduled calls send no body)
 * - too large: 'too_large'
 * - non-empty body that is not a JSON object: null
 */
export async function readOptionalJsonObject(
  req: Request,
  maxBytes = MAX_RELAY_BODY_BYTES,
): Promise<Record<string, unknown> | null | 'too_large'> {
  let text: string | null;
  try {
    text = await readBodyTextCapped(req, maxBytes);
  } catch {
    return null;
  }
  if (text === null) return 'too_large';
  if (text.trim() === '') return {};
  return parseObject(text);
}
