import React from 'react';
import { View, Text } from 'react-native';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

interface SwipeCardNumbersProps {
  numbers: number[];
  strongNumber: number;
}

/** The generated numbers plus the strong number, as chips (#112). */
export function SwipeCardNumbers({ numbers, strongNumber }: SwipeCardNumbersProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <View style={{ flexDirection: 'row', direction: 'ltr', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
      {numbers.map((n) => (
        <View
          key={n}
          style={{
            width: 34,
            height: 34,
            borderRadius: 17,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surfaceSecondary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text
            style={{
              color: colors.text,
              fontVariant: ['tabular-nums'],
              fontWeight: '600',
              fontSize: 14,
            }}
          >
            {n}
          </Text>
        </View>
      ))}
      <View
        accessible
        accessibilityLabel={t('common.strongNumberA11y', { number: strongNumber })}
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          backgroundColor: colors.strong,
          alignItems: 'center',
          justifyContent: 'center',
          marginStart: 6,
        }}
      >
        <Text
          style={{
            color: colors.strongText,
            fontVariant: ['tabular-nums'],
            fontWeight: '600',
            fontSize: 14,
          }}
        >
          {strongNumber}
        </Text>
      </View>
    </View>
  );
}
