import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Shared reduced-motion flag (extracted from Skeleton, DS-7 #213, so
 * Sheet reads the same subscription): one AccessibilityInfo
 * subscription for every animated primitive instance. An event
 * arriving before the initial async read resolves wins — the stale
 * promise result is ignored, so a toggle-on during mount cannot be
 * overwritten back to motion. Tri-state: `null` = not yet known;
 * callers must treat unknown as reduced (no motion until the read
 * resolves), so a reduced-motion user never sees a mount animation.
 */
let reduceMotionFlag: boolean | null = null;
const flagListeners = new Set<() => void>();
let flagSubscription: { remove: () => void } | null = null;
let flagGeneration = 0;

function setReduceMotionFlag(value: boolean): void {
  if (reduceMotionFlag === value) return;
  reduceMotionFlag = value;
  flagListeners.forEach((listener) => listener());
}

function subscribeReduceMotion(listener: () => void): () => void {
  flagListeners.add(listener);
  if (flagSubscription === null) {
    const generation = ++flagGeneration;
    const settle = (enabled: boolean) => {
      // Ignore the initial read if an event already settled it, or
      // if this subscription generation was torn down and replaced
      // (unmount-all + remount) before the read resolved — a stale
      // promise must not settle the fresh generation's flag.
      if (generation === flagGeneration && reduceMotionFlag === null) {
        setReduceMotionFlag(enabled);
      }
    };
    // A rejected read settles as reduced motion: no animation is
    // the safe degradation, and the flag must not stay unknown
    // (Sheet would never fade, Skeleton never pulse) on an
    // unhandled rejection. A later change event still wins.
    AccessibilityInfo.isReduceMotionEnabled().then(settle, () => settle(true));
    flagSubscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotionFlag,
    );
  }
  return () => {
    flagListeners.delete(listener);
    if (flagListeners.size === 0 && flagSubscription !== null) {
      flagSubscription.remove();
      flagSubscription = null;
      reduceMotionFlag = null;
      flagGeneration += 1;
    }
  };
}

/**
 * Test-only: drop the module-level flag and subscription so specs start from
 * the unknown state. The flag is a singleton by design (one AccessibilityInfo
 * subscription for every animated primitive), so it outlives a spec file's
 * mocks, and `jest.restoreAllMocks()` does not reset it — a spec that mocked
 * the read to resolve or never settle would otherwise leak into the next test.
 */
export function resetReduceMotionState(): void {
  flagSubscription?.remove();
  flagSubscription = null;
  flagListeners.clear();
  reduceMotionFlag = null;
  flagGeneration += 1;
}

export function useReduceMotion(): boolean | null {
  return useSyncExternalStore(
    subscribeReduceMotion,
    () => reduceMotionFlag,
    () => null,
  );
}
