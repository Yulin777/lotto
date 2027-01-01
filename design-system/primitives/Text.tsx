import { createContext, useContext, useMemo, type ReactNode } from 'react';
import {
  StyleSheet,
  Text as RNText,
  type StyleProp,
  type TextProps as RNTextProps,
  type TextStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import type { TypeStepName } from '../tokens';
import { LabelToneContext, toneColor, type Tone } from './tone';

export type TextVariant = TypeStepName;
export type TextTone = Tone;
/** Logical alignment: `start`/`end` follow the injected direction. */
export type TextAlign = 'start' | 'center' | 'end';

/** Visual props variant/tone/align own; caller style cannot override. */
type TextLayoutStyle = Omit<
  TextStyle,
  | 'fontSize'
  | 'fontWeight'
  | 'lineHeight'
  | 'letterSpacing'
  | 'textTransform'
  | 'color'
  | 'textAlign'
  | 'opacity'
  | 'fontFamily'
>;

export interface TextProps
  extends Omit<
    RNTextProps,
    | 'style'
    | 'children'
    | 'allowFontScaling'
    | 'adjustsFontSizeToFit'
    | 'minimumFontScale'
    | 'onPress'
    | 'onLongPress'
    | 'onPressIn'
    | 'onPressOut'
  > {
  /**
   * Type-scale step (D4 half-steps included). Default `body`, or the
   * parent Text's variant when nested (RN inheritance, preserved).
   */
  variant?: TextVariant;
  /**
   * Semantic color tone. Default: parent Text's tone when nested, else
   * the surrounding Button's label tone, else `default`. The nearest
   * ancestor Text wins over the Button: an explicitly toned outer Text
   * must not have its nested children recolored to the label tone.
   */
  tone?: TextTone;
  /**
   * Logical alignment. Default: parent Text's align when nested, else
   * `start` (injected direction).
   */
  align?: TextAlign;
  /**
   * Weight override within the DS scale (500/600 only), e.g. button
   * labels. Inherited by nested Text unless restated.
   */
  weight?: '500' | '600';
  /** Layout escape hatch (margins, flex). Size/color stay variant/tone-owned. */
  style?: StyleProp<TextLayoutStyle>;
  children: ReactNode;
}

interface InheritedTextStyle {
  variant: TextVariant;
  tone: TextTone;
  align: TextAlign;
  weight?: '500' | '600';
}
const TextStyleContext = createContext<InheritedTextStyle | null>(null);

/**
 * DS Text primitive (DS-2, #210). Composition-first: children are the
 * content, variant/tone are the only styling decisions. Font scaling is
 * always respected — `allowFontScaling`/`adjustsFontSizeToFit`/
 * `minimumFontScale` are not part of the API (cap with
 * `maxFontSizeMultiplier` only where layout truly breaks). Pressable
 * text is Button/IconButton, so press handlers are excluded too.
 */
export function Text({ variant, tone, align, weight, style, children, ...rest }: TextProps) {
  const theme = useTheme();
  const inherited = useContext(TextStyleContext);
  const labelTone = useContext(LabelToneContext);
  const resolvedVariant = variant ?? inherited?.variant ?? 'body';
  // Nearest ancestor Text first, Button label tone only as fallback
  // (#229 round 2): labelTone-first recolored nested children of an
  // explicitly toned outer Text inside a Button.
  const resolvedTone = tone ?? inherited?.tone ?? labelTone ?? 'default';
  const resolvedAlign = align ?? inherited?.align ?? 'start';
  const resolvedWeight = weight ?? inherited?.weight;
  const textAlign =
    resolvedAlign === 'center'
      ? 'center'
      : (resolvedAlign === 'start') !== theme.isRtl
        ? 'left'
        : 'right';
  const themed = useMemo(
    () =>
      StyleSheet.create({
        text: {
          // Explicit undefined first: steps without letterSpacing/
          // textTransform must still clamp a cast caller style, and
          // opacity/fontFamily are variant/tone-owned, not layout.
          letterSpacing: undefined,
          textTransform: undefined,
          ...theme.typography[resolvedVariant],
          ...(resolvedWeight ? { fontWeight: resolvedWeight } : null),
          color: toneColor(theme.colors, resolvedTone),
          textAlign,
          opacity: 1,
          fontFamily: undefined,
        },
      }),
    [theme, resolvedVariant, resolvedTone, textAlign, resolvedWeight],
  );
  return (
    <TextStyleContext.Provider
      value={{
        variant: resolvedVariant,
        tone: resolvedTone,
        align: resolvedAlign,
        weight: resolvedWeight,
      }}
    >
      <RNText {...rest} allowFontScaling style={[style, themed.text]}>
        {children}
      </RNText>
    </TextStyleContext.Provider>
  );
}
