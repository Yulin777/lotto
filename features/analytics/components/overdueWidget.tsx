import React from 'react';
import { View, Text } from 'react-native';
import type { OverdueEntry } from '../useOverdueData';

interface OverdueWidgetProps {
  entries: OverdueEntry[]; // already sorted most-overdue first
}

export function OverdueWidget({ entries }: OverdueWidgetProps) {
  const top4 = entries.slice(0, 4);

  return (
    <View className="mt-4">
      <Text className="text-base font-semibold text-zinc-800 dark:text-zinc-200 mb-3">
        Sleeping Numbers
      </Text>
      <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
        {top4.map((entry) => (
          <View
            key={entry.number}
            accessible
            accessibilityLabel={`Number ${entry.number}, last drawn ${entry.daysSince} days ago`}
            style={{ alignItems: 'center' }}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: '#312E81',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  color: 'white',
                  fontFamily: 'Courier',
                  fontWeight: '600',
                  fontSize: 14,
                }}
              >
                {entry.number}
              </Text>
            </View>
            <Text className="text-xs text-zinc-700 dark:text-zinc-300 mt-1">
              {entry.daysSince} days since
            </Text>
            <Text className="text-xs text-zinc-400 dark:text-zinc-500">
              last drawn
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
