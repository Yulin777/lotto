/**
 * Retry a fetch-shaped call that failed in a way worth trying again (#136).
 *
 * A 429 or a 5xx is a definite refusal, so resending it cannot duplicate a push.
 * A thrown fetch is not: the request may have reached Expo and been accepted with
 * the response lost, and a 5xx can be generated after acceptance. Retrying those
 * can deliver a batch twice, and that is the accepted trade - a duplicate "results
 * are in" is better than a lost one. Do not build on a no-duplicates guarantee,
 * because there is none.
 *
 * A 4xx answer is not retried: the request itself is wrong, and repeating it only
 * burns the run's time budget.
 */
export interface RetryOptions {
  /** Total attempts, including the first. Default 3. */
  attempts?: number;
  /** Delay before the second attempt, multiplied by the attempt number (linear). Default 250ms. */
  backoffMs?: number;
  /** Injected for tests, so no real sleeping. */
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** True for a network error, a 429, or a 5xx: the server may accept a retry. */
export function isRetryableStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

/**
 * Run `attempt` until it returns a value or runs out of tries. `attempt` signals
 * a retryable failure by returning `{ retry: true }`; anything else it returns is
 * the final answer. A thrown error is treated as retryable (a network failure).
 */
export async function withRetry<T>(
  attempt: (attemptNumber: number) => Promise<{ retry: true } | { retry: false; value: T }>,
  { attempts = 3, backoffMs = 250, sleep = defaultSleep }: RetryOptions = {},
): Promise<{ attempts: number; value: T | null }> {
  let last: T | null = null;
  for (let attemptNumber = 1; attemptNumber <= attempts; attemptNumber++) {
    let outcome: { retry: true } | { retry: false; value: T };
    try {
      outcome = await attempt(attemptNumber);
    } catch {
      outcome = { retry: true };
    }
    if (!outcome.retry) return { attempts: attemptNumber, value: outcome.value };
    last = null;
    if (attemptNumber < attempts) await sleep(backoffMs * attemptNumber);
  }
  return { attempts, value: last };
}
