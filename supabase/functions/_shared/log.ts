/**
 * Log lines that carry the draw they belong to (#99).
 *
 * A draw night runs fetch -> compute -> notify -> analytics as four separate
 * functions. Without a shared key their logs are four unrelated streams, and
 * following one draw means opening each function and guessing. Every line carries
 * `[function draw=<n>]`, so one filter on the draw number shows the whole chain.
 *
 * A logger is immutable: `withDraw` returns a new one. That matters because an
 * Edge Function isolate is reused across requests and requests interleave at every
 * `await` - a logger whose draw could change mid-request would stamp lines with
 * whichever request set it last (#199 review).
 */
export interface Logger {
  info: (message: string, ...rest: unknown[]) => void;
  /** For a per-item failure that the run survives: not an error-level event. */
  warn: (message: string, ...rest: unknown[]) => void;
  error: (message: string, ...rest: unknown[]) => void;
  /** The same logger, stamped with the draw this request is about. */
  withDraw: (drawNumber: number | null | undefined) => Logger;
}

export function createLogger(scope: string, drawNumber?: number | null): Logger {
  const draw = validDraw(drawNumber);
  const prefix = draw === null ? `[${scope}]` : `[${scope} draw=${draw}]`;
  return {
    info: (message, ...rest) => console.log(prefix + ' ' + message, ...rest),
    warn: (message, ...rest) => console.warn(prefix + ' ' + message, ...rest),
    error: (message, ...rest) => console.error(prefix + ' ' + message, ...rest),
    withDraw: (next) => createLogger(scope, next),
  };
}

/**
 * A draw number is a positive safe integer. Anything else - a negative, a float, a
 * value past the safe range - would let a malformed request poison a `draw=` filter.
 */
function validDraw(drawNumber: number | null | undefined): number | null {
  return typeof drawNumber === 'number' && Number.isSafeInteger(drawNumber) && drawNumber > 0
    ? drawNumber
    : null;
}
