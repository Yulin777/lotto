import { View, Pressable, Text } from 'react-native';
import { Lock } from 'lucide-react-native';
import { TIME_RANGES, TIME_RANGE_LABELS, PRO_TIME_RANGES } from '../types';
import type { TimeRange } from '../types';

interface TimeRangeSelectorProps {
  value: TimeRange;
  onChange: (range: TimeRange) => void;
}

export function TimeRangeSelector({ value, onChange }: TimeRangeSelectorProps) {
  return (
    <View
      accessibilityRole="radiogroup"
      className="flex-row gap-2 px-screenPadding"
      style={{ flexWrap: 'wrap' }}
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
            className={`px-3 py-2 items-center justify-center rounded-full flex-row gap-1 ${
              isActive
                ? 'bg-primary dark:bg-primary-dark'
                : 'bg-surface dark:bg-surface-dark border border-border dark:border-border-dark'
            }`}
            style={{ minHeight: 44 }}
          >
            {isPro && <Lock size={12} color={isActive ? 'white' : '#7C3AED'} />}
            <Text
              className={`text-caption font-semibold ${
                isActive ? 'text-white' : 'text-text dark:text-text-dark'
              }`}
            >
              {TIME_RANGE_LABELS[range]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
