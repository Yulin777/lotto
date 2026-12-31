import { useCallback, useEffect, useRef, useState } from 'react';

/** Delay between two revealed numbers, and before the strong number lands. */
const STEP_MS = 50;
const FINAL_MS = 50;

interface StartOptions {
  /** Called only when the animation actually starts, so callers can reset state. */
  onStart?: () => void;
  onNumber: (n: number) => void;
  onDone: () => void;
}

/**
 * Drives the Quick Pick reveal: one number every 50ms, then the strong number.
 *
 * The flag is state, not a ref, so the Quick Pick button renders its disabled
 * state while the animation runs (#97). A ref mirrors it as a synchronous guard:
 * React state only updates after the handler returns, so two taps in the same
 * tick would both pass a state-only check.
 */
export function useQuickPickAnimation() {
  const [isAnimating, setIsAnimating] = useState(false);
  const animatingRef = useRef(false);
  const timeoutIds = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = useCallback(() => {
    timeoutIds.current.forEach(clearTimeout);
    timeoutIds.current = [];
  }, []);

  const setAnimating = useCallback((value: boolean) => {
    animatingRef.current = value;
    setIsAnimating(value);
  }, []);

  // Reset on cleanup as well as on unmount: an effect re-run without a real
  // unmount (StrictMode's double invoke in dev, Fast Refresh) used to leave the
  // hook stranded in "running", with Quick Pick disabled for good (#97).
  useEffect(
    () => () => {
      clearTimers();
      setAnimating(false);
    },
    [clearTimers, setAnimating],
  );

  /** Starts the reveal. Returns false when one is already running. */
  const start = useCallback(
    (numbers: number[], { onStart, onNumber, onDone }: StartOptions): boolean => {
      if (animatingRef.current) return false;
      // Nothing to reveal means no timer would ever clear the flag (#97).
      if (numbers.length === 0) return false;

      setAnimating(true);
      try {
        onStart?.();
      } catch (error) {
        setAnimating(false);
        throw error;
      }
      clearTimers();

      numbers.forEach((n, i) => {
        const id = setTimeout(() => {
          onNumber(n);
          if (i === numbers.length - 1) {
            const finalId = setTimeout(() => {
              try {
                onDone();
              } finally {
                setAnimating(false);
              }
            }, FINAL_MS);
            timeoutIds.current.push(finalId);
          }
        }, i * STEP_MS);
        timeoutIds.current.push(id);
      });

      return true;
    },
    [clearTimers, setAnimating],
  );

  /** Stops a running reveal, leaving the numbers already shown in place. */
  const cancel = useCallback(() => {
    if (!animatingRef.current) return;
    clearTimers();
    setAnimating(false);
  }, [clearTimers, setAnimating]);

  /** Synchronous "can a reveal start now", for callers that act before starting. */
  const canStart = useCallback(() => !animatingRef.current, []);

  return { isAnimating, start, cancel, canStart };
}
