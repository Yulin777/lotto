import { View, Text } from 'react-native';
import { ClearButton } from './clearButton';
import { useTheme } from '@/lib/theme';
import { useTranslation } from '@/lib/i18n';

interface BuildHeaderProps {
  selectedCount: number;
  maxNumbers: number;
  canClear: boolean;
  onClear: () => void;
}

/** Title, Clear and the selected counter at the top of the build screen (#96). */
export function BuildHeader({ selectedCount, maxNumbers, canClear, onClear }: BuildHeaderProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingTop: 12,
        marginBottom: 16,
      }}
    >
      <Text
        style={{
          fontSize: 26,
          fontWeight: '600',
          letterSpacing: -0.5,
          color: colors.text,
        }}
      >
        {t('build.title')}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <ClearButton onClear={onClear} disabled={!canClear} />
        <View
          style={{
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: 8,
            backgroundColor: colors.surfaceSecondary,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <Text
            style={{
              fontSize: 13,
              fontWeight: '600',
              fontVariant: ['tabular-nums'],
              color: selectedCount === maxNumbers ? colors.text : colors.textSecondary,
            }}
          >
            {selectedCount}/{maxNumbers}
          </Text>
        </View>
      </View>
    </View>
  );
}
