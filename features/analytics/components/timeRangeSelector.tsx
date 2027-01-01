import { useTranslation } from '@/lib/i18n';
import { ScrollView, Pressable, Text } from 'react-native';
import { icons } from '@/design-system';
import * as Haptics from 'expo-haptics';
import { TIME_RANGES, PRO_TIME_RANGES } from '../types';
import type { TranslationKey } from '@/lib/i18n';
import type { TimeRange } from '../types';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

interface TimeRangeSelectorProps {
  value: TimeRange;
  onChange: (range: TimeRange) => void;
}

const TIME_RANGE_KEYS: Record<TimeRange, TranslationKey> = {
  all_time: 'analytics.allTime',
  last_year: 'analytics.lastYear',
  last_6_months: 'analytics.last6Months',
  last_30_days: 'analytics.last30Days',
  last_50_draws: 'analytics.last50Draws',
  last_100_draws: 'analytics.last100Draws',
  last_500_draws: 'analytics.last500Draws',
  last_1000_draws: 'analytics.last1000Draws',
};

export function TimeRangeSelector({ value, onChange }: TimeRangeSelectorProps) {
  const { colors } = useTheme();
  const { t, isRTL } = useTranslation();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      // Follow the app language direction so Hebrew starts from the right and scrolls left.
      style={{ direction: isRTL ? 'rtl' : 'ltr' }}
      accessibilityRole="radiogroup"
      contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}
    >
      {TIME_RANGES.map((range) => {
        const isActive = value === range;
        const isPro = PRO_TIME_RANGES.includes(range);

        return (
          <ThemedPressable
            key={range}
            accessibilityRole="radio"
            accessibilityState={{ checked: isActive }}
            accessibilityLabel={t(TIME_RANGE_KEYS[range]) + (isPro ? t('analytics.proFeatureSuffix') : '')}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onChange(range);
            }}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 9999,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              backgroundColor: isActive ? colors.primary : colors.surface,
              borderWidth: 1,
              borderColor: isActive ? colors.primary : colors.border,
            }}
          >
            {isPro && <icons.Lock size={11} color={isActive ? colors.primaryText : colors.accent} />}
            <Text
              style={{
                fontSize: 12.5,
                fontWeight: isActive ? '600' : '500',
                color: isActive ? colors.primaryText : colors.textSecondary,
              }}
            >
              {t(TIME_RANGE_KEYS[range])}
            </Text>
          </ThemedPressable>
        );
      })}
    </ScrollView>
  );
}
