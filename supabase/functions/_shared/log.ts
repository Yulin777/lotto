/**
 * Log lines that carry the draw they belong to (#99).
 *
 * A draw night runs fetch -> compute -> notify -> analytics as four separate
 * functions. Without a shared key their logs are four unrelated streams, and
 * following one draw means opening each function and guessing. Every line now
 * carries `[function draw=<n>]`, so one filter on the draw number shows the
 * whole chain.
 */
export interface Logger {
  info: (message: string, ...rest: unknown[]) => void;
  /** For a per-item failure that the run survives: not an error-level event. */
  warn: (message: string, ...rest: unknown[]) => void;
  error: (message: string, ...rest: unknown[]) => void;
  /** Set once the draw is known; earlier lines carry the function name alone. */
  setDraw: (drawNumber: number | null | undefined) => void;
}

export function createLogger(scope: string): Logger {
  let draw: number | null = null;
  const prefix = () => (draw === null ? `[${scope}]` : `[${scope} draw=${draw}]`);
  return {
    info: (message, ...rest) => console.log(prefix() + ' ' + message, ...rest),
    warn: (message, ...rest) => console.warn(prefix() + ' ' + message, ...rest),
    error: (message, ...rest) => console.error(prefix() + ' ' + message, ...rest),
    setDraw: (drawNumber) => {
      // A draw number is a positive integer; `draw=-5` or `draw=3.14` would let a
      // malformed request poison a `draw=` filter (#199 review).
      draw = typeof drawNumber === 'number' && Number.isSafeInteger(drawNumber) && drawNumber > 0 ? drawNumber : null;
    },
  };
}
