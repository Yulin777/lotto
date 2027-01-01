import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { motion, radius, spacing } from '../tokens';
import {
  BUTTON_BORDER_WIDTH,
  DISABLED_OPACITY,
  MIN_TOUCH_TARGET,
  assertAccessibleName,
} from './buttonVariants';
import { ROW_STYLE_CLAMP, type RowLayoutStyle } from './layoutStyle';
import { Text } from './Text';
import { LabelToneContext, type Tone } from './tone';
import { useReduceMotion } from './useReduceMotion';

export interface SegmentedControlProps {
  /** Selected option value; may match no Item (indicator hidden,
   * nothing checked) while a value is still loading. */
  value: string;
  onValueChange: (value: string) => void;
  /** Accessible name of the radiogroup, e.g. "Theme". */
  accessibilityLabel: string;
  disabled?: boolean;
  testID?: string;
  /** Layout only; track arrangement is owned — see layoutStyle.ts. */
  style?: StyleProp<RowLayoutStyle>;
  /** `SegmentedControl.Item` children only — options are composition,
   * not a data array. */
  children: ReactNode;
}

export interface SegmentedControlItemProps {
  value: string;
  /** Icon slot composed from the curated set (D3); tone follows
   * selection via context. */
  icon?: ReactNode;
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
  children: string;
}

interface SegmentedContextValue {
  value: string;
  onValueChange: (value: string) => void;
  disabled: boolean;
}
const SegmentedContext = createContext<SegmentedContextValue | null>(null);

// Adopted geometry (profile ThemeToggle): 3pt track padding rounds
// to spacing.xs; the indicator radius is one step inside the track.
const TRACK_PADDING = spacing.xs;

/**
 * DS SegmentedControl primitive (DS-8, #216): one-of-many selector
 * with options as children (`SegmentedControl.Item`), the profile
 * theme-toggle pattern generalized. Semantics are radiogroup +
 * radio/checked (a setting with one current value, as Chip
 * role="radio"), not tab/tablist — there are no tab panels.
 * Selected label is `default` tone on the `surface` indicator
 * (17.5:1 light / 13.0:1 dark), unselected `secondary` on
 * `surfaceSecondary` (5.2/5.5:1); both AA. Items are >=44pt tall
 * (profile shipped 40). Haptics stay app-side: wrap onValueChange.
 *
 * Direction follows the injected theme direction (profile forced
 * LTR; the DS row mirrors, and the indicator translates toward the
 * logical end). The indicator slides over `motion.base` with RN
 * Animated; under reduced motion — or before the preference is
 * known — it jumps. First layout positions it without animating.
 */
export function SegmentedControl({
  value,
  onValueChange,
  accessibilityLabel,
  disabled = false,
  testID,
  style,
  children,
}: SegmentedControlProps) {
  const theme = useTheme();
  assertAccessibleName(accessibilityLabel, 'SegmentedControl');
  const reduceMotion = useReduceMotion();
  const [containerWidth, setContainerWidth] = useState(0);
  const [translateX] = useState(() => new Animated.Value(0));
  const positioned = useRef(false);

  const items = Children.toArray(children).filter(
    (child): child is ReactElement<SegmentedControlItemProps> =>
      isValidElement(child) && child.type === SegmentedControlItem,
  );
  if (__DEV__) {
    if (items.length !== Children.count(children)) {
      throw new Error('SegmentedControl children must be SegmentedControl.Item elements');
    }
    const values = items.map((item) => item.props.value);
    if (new Set(values).size !== values.length) {
      throw new Error('SegmentedControl.Item values must be unique');
    }
  }
  const activeIndex = items.findIndex((item) => item.props.value === value);
  const segmentWidth =
    containerWidth > 0 && items.length > 0
      ? (containerWidth - TRACK_PADDING * 2) / items.length
      : 0;

  useEffect(() => {
    if (segmentWidth <= 0 || activeIndex < 0) return;
    const target = activeIndex * segmentWidth * (theme.isRtl ? -1 : 1);
    if (!positioned.current || reduceMotion !== false) {
      translateX.setValue(target);
      positioned.current = true;
      return;
    }
    const animation = Animated.timing(translateX, {
      toValue: target,
      duration: motion.base,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [activeIndex, segmentWidth, theme.isRtl, reduceMotion, translateX]);

  const themed = useMemo(
    () =>
      StyleSheet.create({
        track: {
          ...ROW_STYLE_CLAMP,
          flexDirection: 'row',
          direction: theme.direction,
          backgroundColor: theme.colors.surfaceSecondary,
          borderRadius: radius.md,
          padding: TRACK_PADDING,
          borderWidth: BUTTON_BORDER_WIDTH,
          borderColor: theme.colors.border,
          position: 'relative',
          opacity: disabled ? DISABLED_OPACITY : 1,
        },
        indicator: {
          position: 'absolute',
          top: TRACK_PADDING,
          start: TRACK_PADDING,
          bottom: TRACK_PADDING,
          width: segmentWidth,
          borderRadius: radius.sm,
          backgroundColor: theme.colors.surface,
          borderWidth: BUTTON_BORDER_WIDTH,
          borderColor: theme.colors.border,
        },
      }),
    [theme, disabled, segmentWidth],
  );

  const handleLayout = (event: LayoutChangeEvent) => {
    setContainerWidth(event.nativeEvent.layout.width);
  };

  return (
    <SegmentedContext.Provider value={{ value, onValueChange, disabled }}>
      <View
        testID={testID}
        accessibilityRole="radiogroup"
        accessibilityLabel={accessibilityLabel}
        onLayout={handleLayout}
        style={[style, themed.track]}
      >
        {segmentWidth > 0 && activeIndex >= 0 ? (
          <Animated.View
            testID={testID ? `${testID}-indicator` : undefined}
            pointerEvents="none"
            style={[themed.indicator, { transform: [{ translateX }] }]}
          />
        ) : null}
        {children}
      </View>
    </SegmentedContext.Provider>
  );
}

function SegmentedControlItem({
  value,
  icon,
  disabled = false,
  accessibilityLabel,
  testID,
  children,
}: SegmentedControlItemProps) {
  const group = useContext(SegmentedContext);
  if (!group) {
    throw new Error('SegmentedControl.Item must be used within SegmentedControl');
  }
  assertAccessibleName(accessibilityLabel ?? children, 'SegmentedControl.Item');
  const selected = group.value === value;
  const itemDisabled = group.disabled || disabled;
  const labelTone: Tone = selected ? 'default' : 'secondary';

  return (
    <Pressable
      testID={testID}
      onPress={() => group.onValueChange(value)}
      disabled={itemDisabled}
      accessibilityRole="radio"
      accessibilityLabel={accessibilityLabel ?? children}
      accessibilityState={{ checked: selected, disabled: itemDisabled }}
      style={[styles.item, itemDisabled && !group.disabled ? styles.itemDisabled : null]}
    >
      <LabelToneContext.Provider value={labelTone}>
        {icon}
        <Text variant="bodySm" tone={labelTone} weight={selected ? '600' : '500'} align="center">
          {children}
        </Text>
      </LabelToneContext.Provider>
    </Pressable>
  );
}

SegmentedControl.Item = SegmentedControlItem;

const styles = StyleSheet.create({
  item: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: MIN_TOUCH_TARGET,
    zIndex: 1,
  },
  itemDisabled: { opacity: DISABLED_OPACITY },
});
