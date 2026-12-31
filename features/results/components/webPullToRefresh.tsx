import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useTheme } from '@/lib/theme';

export const PULL_THRESHOLD = 70;
const MAX_PULL = 120;
const RESISTANCE = 0.5;
const START_SLOP = 6;

/** Pull distance after resistance, capped. */
export function pullDistance(dy: number): number {
  return Math.max(0, Math.min(MAX_PULL, dy * RESISTANCE));
}

function findScroller(target: EventTarget | null, root: HTMLElement): HTMLElement {
  let node = target instanceof HTMLElement ? target : null;
  while (node) {
    const overflowY = getComputedStyle(node).overflowY;
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) {
      return node;
    }
    if (node === root) break;
    node = node.parentElement;
  }
  return root;
}

/**
 * Web-only pull-to-refresh (RN-web's RefreshControl is a no-op). Listens to
 * touch events on the wrapper: a downward drag that starts with the list
 * scrolled to the top moves the indicator with resistance; releasing past
 * PULL_THRESHOLD calls onRefresh. Upward/horizontal drags and drags that start
 * mid-list are left to normal scrolling.
 */
export function WebPullToRefresh({
  onRefresh,
  refreshing,
  children,
}: {
  onRefresh: () => void;
  refreshing: boolean;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const [pull, setPull] = useState(0);
  const stateRef = useRef({ onRefresh, refreshing });
  useEffect(() => {
    stateRef.current = { onRefresh, refreshing };
  }, [onRefresh, refreshing]);

  useEffect(() => {
    const root = ref.current as unknown as HTMLElement | null;
    if (!root) return;

    const html = document.documentElement;
    const prevHtml = html.style.overscrollBehaviorY;
    const prevBody = document.body.style.overscrollBehaviorY;
    html.style.overscrollBehaviorY = 'contain';
    document.body.style.overscrollBehaviorY = 'contain';

    let startX = 0;
    let startY = 0;
    let tracking = false;
    let pulling = false;
    let distance = 0;
    let scroller: HTMLElement | null = null;

    const reset = () => {
      tracking = false;
      pulling = false;
      distance = 0;
      setPull(0);
    };

    const onStart = (e: TouchEvent) => {
      reset();
      if (e.touches.length !== 1 || stateRef.current.refreshing) return;
      scroller = findScroller(e.target, root);
      scroller.style.overscrollBehaviorY = 'contain';
      if (scroller.scrollTop > 0) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      tracking = true;
    };

    const onMove = (e: TouchEvent) => {
      if (!tracking || e.touches.length !== 1) return;
      const dy = e.touches[0].clientY - startY;
      const dx = e.touches[0].clientX - startX;
      if (!pulling) {
        if (Math.abs(dx) > START_SLOP && Math.abs(dx) > Math.abs(dy)) return reset();
        if (dy < -START_SLOP) return reset();
        if (dy <= START_SLOP) return;
        if ((scroller?.scrollTop ?? 0) > 0) return reset();
        pulling = true;
      }
      if (dy <= 0) {
        distance = 0;
        setPull(0);
        return;
      }
      if (e.cancelable) e.preventDefault();
      distance = pullDistance(dy);
      setPull(distance);
    };

    const onEnd = () => {
      const shouldRefresh = pulling && distance >= PULL_THRESHOLD;
      reset();
      if (shouldRefresh) stateRef.current.onRefresh();
    };

    root.addEventListener('touchstart', onStart, { passive: true });
    root.addEventListener('touchmove', onMove, { passive: false });
    root.addEventListener('touchend', onEnd);
    root.addEventListener('touchcancel', reset);
    return () => {
      root.removeEventListener('touchstart', onStart);
      root.removeEventListener('touchmove', onMove);
      root.removeEventListener('touchend', onEnd);
      root.removeEventListener('touchcancel', reset);
      html.style.overscrollBehaviorY = prevHtml;
      document.body.style.overscrollBehaviorY = prevBody;
    };
  }, []);

  const visible = refreshing || pull > 0;
  const offset = refreshing ? PULL_THRESHOLD * 0.6 : pull * 0.6;

  return (
    <View ref={ref} style={{ flex: 1 }}>
      {children}
      {visible && (
        <View
          testID="web-pull-indicator"
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 8 + offset,
            alignSelf: 'center',
            width: 36,
            height: 36,
            borderRadius: 18,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.bg,
            borderWidth: 1,
            borderColor: colors.border,
            opacity: refreshing ? 1 : Math.min(1, pull / PULL_THRESHOLD),
            zIndex: 2,
          }}
        >
          <ActivityIndicator size="small" color={colors.primary} animating={refreshing} />
        </View>
      )}
    </View>
  );
}
