import React from 'react';
import { View, Text } from 'react-native';
import { useIsDark } from '@/lib/useIsDark';
import { WidgetHeader } from './cardInfoButton';
import { C } from '@/constants/Colors';
import type { OverdueEntry } from '../useOverdueData';

interface OverdueWidgetProps {
  entries: OverdueEntry[];
}

const GRADIENT_COLORS = ['#DC2626', '#EF4444', '#F97316', '#FB923C'];

export function OverdueWidget({ entries }: OverdueWidgetProps) {
  const isDark = useIsDark();
  const top4 = entries.slice(0, 4);

  return (
    <View>
      <WidgetHeader
        title="Overdue Numbers"
        description="Numbers that haven't appeared in the longest time. Some players pick overdue numbers expecting them to 'catch up' — this is known as the gambler's fallacy, but it's a popular strategy."
      />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {top4.map((entry, i) => (
          <View
            key={entry.number}
            accessible
            accessibilityLabel={`Number ${entry.number}, last drawn ${entry.daysSince} days ago`}
            style={{
              flex: 1,
              backgroundColor: isDark ? C.surfaceDark : C.surface,
              borderRadius: 10,
              paddingVertical: 12,
              alignItems: 'center',
              borderTopWidth: 3,
              borderTopColor: GRADIENT_COLORS[i] ?? '#F97316',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: isDark ? 0 : 0.05,
              shadowRadius: 3,
              elevation: isDark ? 0 : 1,
            }}
          >
            <Text
              style={{
                fontSize: 28,
                fontWeight: '700',
                color: isDark ? '#F0F0F5' : C.text,
                fontVariant: ['tabular-nums'],
              }}
            >
              {String(entry.number).padStart(2, '0')}
            </Text>
            <Text
              style={{
                fontSize: 11,
                color: GRADIENT_COLORS[i] ?? '#F97316',
                fontWeight: '600',
                marginTop: 2,
              }}
            >
              {entry.daysSince} days
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
