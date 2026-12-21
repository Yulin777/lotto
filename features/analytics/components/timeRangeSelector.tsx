import { ScrollView, Pressable, Text } from 'react-native';
import { Lock } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { TIME_RANGES, TIME_RANGE_LABELS, PRO_TIME_RANGES } from '../types';
import type { TimeRange } from '../types';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

interface TimeRangeSelectorProps {
  value: TimeRange;
  onChange: (range: TimeRange) => void;
}

export function TimeRangeSelector({ value, onChange }: TimeRangeSelectorProps) {
  const { colors } = useTheme();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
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
            accessibilityLabel={`${TIME_RANGE_LABELS[range]}${isPro ? ', Pro feature' : ''}`}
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
            {isPro && <Lock size={11} color={isActive ? colors.primaryText : colors.accent} />}
            <Text
              style={{
                fontSize: 12.5,
                fontWeight: isActive ? '600' : '500',
                color: isActive ? colors.primaryText : colors.textSecondary,
              }}
            >
              {TIME_RANGE_LABELS[range]}
            </Text>
          </ThemedPressable>
        );
      })}
    </ScrollView>
  );
}
