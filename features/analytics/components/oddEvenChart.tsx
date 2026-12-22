import { useTranslation } from '@/lib/i18n';
import React from 'react';
import { View, Text } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { WidgetHeader } from './cardInfoButton';
import type { DrawResult } from '@/lib/types';
import { useTheme } from '@/lib/theme';

interface OddEvenChartProps {
  draws: DrawResult[];
}

function computeOddEvenRatio(draws: DrawResult[]): { oddPct: number; evenPct: number } {
  if (draws.length === 0) return { oddPct: 0, evenPct: 0 };
  let totalOdd = 0;
  let totalNumbers = 0;
  for (const draw of draws) {
    for (const n of draw.numbers) {
      if (n % 2 === 1) totalOdd++;
      totalNumbers++;
    }
  }
  if (totalNumbers === 0) return { oddPct: 0, evenPct: 0 };
  const oddPct = Math.round((totalOdd / totalNumbers) * 100);
  return { oddPct, evenPct: 100 - oddPct };
}

export const OddEvenChart = React.memo(function OddEvenChart({ draws }: OddEvenChartProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  if (draws.length === 0) return null;

  const { oddPct } = computeOddEvenRatio(draws);
  const SIZE = 104;
  const STROKE = 10;
  const RADIUS = (SIZE - STROKE) / 2;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
  const oddArc = (oddPct / 100) * CIRCUMFERENCE;
  const CENTER = SIZE / 2;

  return (
    <View style={{ flex: 1 }}>
      <WidgetHeader
        title={t('analytics.oddEven')}
        titleSize={13.5}
        description={t('analytics.oddEvenDesc')}
      />
      <View
        style={{
          flex: 1,
          backgroundColor: colors.surface,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: colors.border,
          padding: 16,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View style={{ width: SIZE, height: SIZE, position: 'relative' }}>
          <Svg width={SIZE} height={SIZE}>
            <Circle
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              stroke={colors.accent}
              strokeWidth={STROKE}
              fill="none"
            />
            <Circle
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              stroke={colors.primary}
              strokeWidth={STROKE}
              fill="none"
              strokeDasharray={`${oddArc} ${CIRCUMFERENCE - oddArc}`}
              strokeDashoffset={CIRCUMFERENCE * 0.25}
              strokeLinecap="round"
            />
          </Svg>
          <View
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text
              style={{
                fontSize: 19,
                fontWeight: '600',
                fontVariant: ['tabular-nums'],
                color: colors.text,
              }}
            >
              {oddPct}%
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 14, marginTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: colors.primary }} />
            <Text style={{ fontSize: 11.5, color: colors.textSecondary, fontWeight: '500' }}>{t('analytics.odd')}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: colors.accent }} />
            <Text style={{ fontSize: 11.5, color: colors.textSecondary, fontWeight: '500' }}>{t('analytics.even')}</Text>
          </View>
        </View>
      </View>
    </View>
  );
});
