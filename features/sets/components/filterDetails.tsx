import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Platform, type Pressable } from 'react-native';
import { useTheme } from '@/lib/theme';

type PressableRef = React.ElementRef<typeof Pressable>;

/**
 * What the counter/badge needs in order to open the filter list. Derived from
 * the hook so the two can never drift (#112 review): the card headers take this
 * instead of `Record<string, unknown>`, which threw the type away.
 */
export type CounterProps = ReturnType<typeof useFilterDetails>['counterProps'];

/**
 * Open/close state for the inline list of applied Expert Pick filters, shared by
 * the bulk-review swipe cards and the saved-set cards in My Sets.
 *
 * Close behavior (same everywhere):
 * - pressing the counter again toggles the list closed;
 * - web: a pointer press anywhere else (card, page, another card) closes it;
 * - native: a touch elsewhere on the card closes it (see cardTouchStartProps).
 */
export function useFilterDetails() {
  const [showFilters, setShowFilters] = useState(false);
  const counterRef = useRef<PressableRef>(null);
  // Native only: set when a touch starts on the counter, so the card's touch handler
  // doesn't treat that touch as "elsewhere" and close the list before the press toggles it.
  const counterTouched = useRef(false);
  const toggleFilters = useCallback(() => setShowFilters((v) => !v), []);
  const closeFilters = useCallback(() => setShowFilters(false), []);

  // While the filter list is open, a tap anywhere else on the web (card, page, another
  // card) closes it. Capture phase, so it works even where a child stops propagation.
  // The counter itself is excluded so its own press toggles the list closed.
  // Listening never claims the gesture, so swipes and page scrolling are unaffected.
  useEffect(() => {
    if (!showFilters || Platform.OS !== 'web' || typeof document === 'undefined') return;
    const onPointerDown = (e: Event) => {
      const node = counterRef.current as unknown as HTMLElement | null;
      if (node && e.target && typeof node.contains === 'function' && node.contains(e.target as Node)) {
        return;
      }
      setShowFilters(false);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [showFilters]);

  // Native: clear a stale flag left by a counter touch while the list was closed.
  useEffect(() => {
    counterTouched.current = false;
  }, [showFilters]);

  /** Spread onto the tappable counter/badge. */
  const counterProps = {
    ref: counterRef,
    onTouchStart: Platform.OS !== 'web' ? () => { counterTouched.current = true; } : undefined,
    onPress: toggleFilters,
  };

  /** Spread onto the card container (native only). */
  const cardTouchStartProps = {
    onTouchStart:
      Platform.OS !== 'web' && showFilters
        ? () => {
            // Native: a touch elsewhere on the card closes the list. Don't claim
            // the touch, so gestures (swipes, long-press) still receive it.
            if (counterTouched.current) {
              counterTouched.current = false;
              return;
            }
            setShowFilters(false);
          }
        : undefined,
  };

  return { showFilters, counterProps, cardTouchStartProps, closeFilters };
}

interface AppliedFiltersListProps {
  labels: string[];
  testID?: string;
  style?: object;
}

/**
 * Inline list of applied Expert Pick filters, styled like the Expert Pick info
 * tooltips. Rendered inside the card, under its header row.
 */
export function AppliedFiltersList({ labels, testID, style }: AppliedFiltersListProps) {
  const { colors } = useTheme();
  return (
    <View
      testID={testID}
      style={[
        {
          marginBottom: 10,
          paddingTop: 8,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          gap: 3,
        },
        style,
      ]}
    >
      {labels.map((label) => (
        <View key={label} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 7 }}>
          <View
            style={{
              width: 5,
              height: 5,
              borderRadius: 2.5,
              backgroundColor: colors.accent,
              marginTop: 6,
            }}
          />
          <Text style={{ flex: 1, color: colors.textSecondary, fontSize: 12, lineHeight: 17 }}>
            {label}
          </Text>
        </View>
      ))}
    </View>
  );
}
