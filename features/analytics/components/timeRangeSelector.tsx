import { ScrollView, Pressable, Text } from 'react-native';
import { Lock } from 'lucide-react-native';
import { C } from '@/constants/Colors';
import { useIsDark } from '@/lib/useIsDark';
import { TIME_RANGES, TIME_RANGE_LABELS, PRO_TIME_RANGES } from '../types';
import type { TimeRange } from '../types';

interface TimeRangeSelectorProps {
  value: TimeRange;
  onChange: (range: TimeRange) => void;
}

export function TimeRangeSelector({ value, onChange }: TimeRangeSelectorProps) {
  const isDark = useIsDark();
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
          <Pressable
            key={range}
            accessibilityRole="radio"
            accessibilityState={{ checked: isActive }}
            accessibilityLabel={`${TIME_RANGE_LABELS[range]}${isPro ? ', Pro feature' : ''}`}
            onPress={() => onChange(range)}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 20,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              backgroundColor: isActive ? C.primary : (isDark ? C.surfaceDark : 'transparent'),
              borderWidth: isActive ? 0 : 1,
              borderColor: isDark ? C.borderDark : C.border,
            }}
          >
            {isPro && <Lock size={11} color={isActive ? 'white' : '#7C3AED'} />}
            <Text
              style={{
                fontSize: 12,
                fontWeight: '600',
                color: isActive ? '#FFFFFF' : (isDark ? '#F0F0F5' : C.text),
              }}
            >
              {TIME_RANGE_LABELS[range]}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
