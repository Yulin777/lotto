import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

type ThemedPressableProps = Omit<PressableProps, 'style' | 'children'> & {
  /** Static style. Layout props go on the Pressable, visuals on an inner View. */
  style?: StyleProp<ViewStyle>;
  pressedOpacity?: number;
  children?: ReactNode;
};

const OUTER_KEYS = new Set<string>([
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'alignSelf',
  'width',
  'minWidth',
  'maxWidth',
  'margin',
  'marginTop',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'marginHorizontal',
  'marginVertical',
  'marginStart',
  'marginEnd',
  'position',
  'top',
  'bottom',
  'left',
  'right',
  'zIndex',
]);

/**
 * Pressable whose visual style lives on an inner View.
 *
 * A function style prop (style={({ pressed }) => ...}) on Pressable was dropped
 * on web by NativeWind's css-interop (removed in #59), which removed backgrounds,
 * padding, borders and flexDirection. Kept as a safeguard: the Pressable itself gets only a
 * plain object style (sizing / flex / margins), and all visuals are applied to
 * an inner View, while pressed feedback is still supported.
 */
export function ThemedPressable({
  style,
  pressedOpacity = 0.85,
  children,
  disabled,
  ...rest
}: ThemedPressableProps) {
  const flat = (StyleSheet.flatten(style) ?? {}) as ViewStyle;
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(flat)) {
    if (OUTER_KEYS.has(key)) outer[key] = value;
    else inner[key] = value;
  }
  const stretches = outer.flex !== undefined || outer.flexGrow !== undefined || outer.width !== undefined;

  return (
    <Pressable {...rest} disabled={disabled} style={outer as ViewStyle}>
      {({ pressed }) => (
        <View
          style={[
            inner as ViewStyle,
            stretches ? { flexGrow: 1, alignSelf: 'stretch' } : null,
            pressed && !disabled ? { opacity: pressedOpacity } : null,
          ]}
        >
          {children}
        </View>
      )}
    </Pressable>
  );
}
