import { View, Text } from 'react-native';
import { WidgetHeader } from './cardInfoButton';
import type { OverdueEntry } from '../useOverdueData';
import { useTheme } from '@/lib/theme';

interface OverdueWidgetProps {
  entries: OverdueEntry[];
}

export function OverdueWidget({ entries }: OverdueWidgetProps) {
  const { colors } = useTheme();
  const top4 = entries.slice(0, 4);

  return (
    <View>
      <WidgetHeader
        title="Overdue Numbers"
        description="Numbers that haven't appeared in the longest time. Some players pick overdue numbers expecting them to 'catch up' — this is known as the gambler's fallacy, but it's a popular strategy."
      />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {top4.map((entry, i) => (
          <View
            key={entry.number}
            accessible
            accessibilityLabel={`Number ${entry.number}, last drawn ${entry.daysSince} days ago`}
            style={{
              flex: 1,
              backgroundColor: colors.surface,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: i === 0 ? colors.borderStrong : colors.border,
              paddingVertical: 14,
              alignItems: 'center',
            }}
          >
            <Text
              style={{
                fontSize: 24,
                fontWeight: '600',
                color: colors.text,
                fontVariant: ['tabular-nums'],
                letterSpacing: -0.5,
              }}
            >
              {String(entry.number).padStart(2, '0')}
            </Text>
            <Text
              style={{
                fontSize: 11.5,
                color: i === 0 ? colors.strong : colors.textSecondary,
                fontWeight: '500',
                fontVariant: ['tabular-nums'],
                marginTop: 3,
              }}
            >
              {entry.daysSince}d
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
