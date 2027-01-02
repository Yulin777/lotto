import type { ReactNode } from 'react';
import { View, Pressable, type StyleProp, type ViewStyle } from 'react-native';
import type { CounterProps } from './filterDetails';

interface FilterCounterProps {
  canShowFilters: boolean;
  showFilters: boolean;
  counterProps: CounterProps;
  /** The screen-reader name: a count on the swipe cards, the source badge in My Sets. */
  accessibilityLabel: string;
  /** The pin/delete menu, where the card has one (My Sets). */
  onLongPress?: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/**
 * The filter counter both card headers render (#323, finding 7).
 *
 * The behaviour here is the part that was worth sharing: the counter props
 * spread from `useFilterDetails`, the button role, the expanded state, the 10pt
 * hit slop, the long-press menu, and the plain view it becomes when this card
 * has no filters to show. Two copies of that meant two places for a
 * filter-count bug.
 *
 * The icon and the count stay with each header, because they genuinely differ:
 * one is a source badge with the count appended, the other a position counter
 * over the bulk-review cards. Only the shell is shared, which is why the two
 * headers are still two components.
 */
export function FilterCounter({
  canShowFilters,
  showFilters,
  counterProps,
  accessibilityLabel,
  onLongPress,
  testID,
  style,
  children,
}: FilterCounterProps) {
  if (!canShowFilters) return <View style={style}>{children}</View>;
  return (
    <Pressable
      {...counterProps}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ expanded: showFilters }}
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      onLongPress={onLongPress}
      // Only meaningful with a menu; left undefined so RN keeps its default elsewhere.
      delayLongPress={onLongPress ? 400 : undefined}
      style={style}
    >
      {children}
    </Pressable>
  );
}
