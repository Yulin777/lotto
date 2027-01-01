import { useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import type { IconSize } from '../tokens';
import type { LucideIcon } from '../icons';
import { LabelToneContext, toneColor, type Tone } from './tone';

export interface IconProps {
  /**
   * A curated icon component from the DS set (D3), passed as a component,
   * never an `iconName` string: `<Icon icon={icons.ChevronRight} />`.
   */
  icon: LucideIcon;
  /** Size token: sm 16 / md 20 / lg 24. Default md. */
  size?: IconSize;
  /**
   * Foreground tone. Defaults to the surrounding Button's label tone
   * when composed inside one, else the default text color.
   */
  tone?: Tone;
  /**
   * Directional icons (chevrons, arrows) mirror in RTL. Opt-in per use:
   * most icons (check, star, trash) must not flip. Flipping keys off the
   * direction injected into ThemeProvider, because this app drives RTL
   * from language, not I18nManager.
   */
  directional?: boolean;
  testID?: string;
}

/**
 * DS icon wrapper (DS-2, #210; deferred from DS-1): size tokens, theme
 * color by default, RTL mirroring for directional icons. Decorative by
 * default — the accessible name belongs to the surrounding control
 * (Button label, IconButton's required accessibilityLabel).
 *
 * The wrapper View owns testID/transform/a11y-hiding: lucide spreads
 * extra props onto the Svg AND every child path, so passing them to
 * the glyph duplicates testID and double-applies the flip transform
 * (view + path in viewBox coords). The glyph gets only size/color.
 */
export function Icon({ icon: Glyph, size = 'md', tone, directional, testID }: IconProps) {
  const theme = useTheme();
  const labelTone = useContext(LabelToneContext);
  const flip = directional === true && theme.isRtl;
  return (
    <View
      testID={testID}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={flip ? styles.flipped : undefined}
    >
      <Glyph size={theme.iconSizes[size]} color={toneColor(theme.colors, tone ?? labelTone ?? 'default')} />
    </View>
  );
}

const styles = StyleSheet.create({
  flipped: {
    transform: [{ scaleX: -1 }],
  },
});
