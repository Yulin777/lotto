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
  error: (message: string, ...rest: unknown[]) => void;
  /** Set once the draw is known; earlier lines carry the function name alone. */
  setDraw: (drawNumber: number | null | undefined) => void;
  /** The current prefix, exposed so a test can pin the format. */
  prefix: () => string;
}

export function createLogger(scope: string): Logger {
  let draw: number | null = null;
  const prefix = () => (draw === null ? `[${scope}]` : `[${scope} draw=${draw}]`);
  return {
    info: (message, ...rest) => console.log(prefix() + ' ' + message, ...rest),
    error: (message, ...rest) => console.error(prefix() + ' ' + message, ...rest),
    setDraw: (drawNumber) => {
      draw = typeof drawNumber === 'number' && Number.isFinite(drawNumber) ? drawNumber : null;
    },
    prefix,
  };
}
