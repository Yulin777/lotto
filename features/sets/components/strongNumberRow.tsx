import { View, Text, useWindowDimensions } from 'react-native';
import { NumberCell } from './numberCell';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { getLayoutWidth } from '@/lib/webLayout';
import { STRONG_MAX } from '@/lib/gameConstants';

const COLUMNS = 7;
const SCREEN_PADDING = 16;
const GAP = 6;

interface StrongNumberRowProps {
  selectedStrong: number | null;
  onSelectStrong: (n: number) => void;
}

export function StrongNumberRow({
  selectedStrong,
  onSelectStrong,
}: StrongNumberRowProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const cellSize = Math.floor(
    (getLayoutWidth(width) - 2 * SCREEN_PADDING - (COLUMNS - 1) * GAP) / COLUMNS,
  );

  return (
    <View>
      <Text
        style={{
          fontSize: 12,
          fontWeight: '600',
          letterSpacing: 0.5,
          textTransform: 'uppercase',
          color: colors.textMuted,
          marginBottom: 10,
          paddingHorizontal: SCREEN_PADDING,
        }}
      >
        {t('build.strongNumber')}
      </Text>
      <View
        style={{
          flexDirection: 'row',
          direction: 'ltr',
          gap: GAP,
          paddingHorizontal: SCREEN_PADDING,
        }}
      >
        {Array.from({ length: STRONG_MAX }, (_, i) => i + 1).map((n) => (
          <NumberCell
            key={n}
            value={n}
            selected={selectedStrong === n}
            onPress={onSelectStrong}
            variant="strong"
            size={cellSize}
          />
        ))}
      </View>
    </View>
  );
}
