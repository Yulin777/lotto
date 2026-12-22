import { useTranslation, type TranslateFn } from '@/lib/i18n';
import React from 'react';
import { View, Text } from 'react-native';
import type { MatchHistoryPoint } from '../useMatchHistory';
import { useTheme, type ThemeColors } from '@/lib/theme';

interface MatchHistoryChartProps {
  points: MatchHistoryPoint[];
}

const MAX_BAR_HEIGHT = 100;
const MAX_MATCH = 6;
const MAX_VISIBLE_POINTS = 20;

function getBarColor(matchCount: number, colors: ThemeColors): string {
  if (matchCount >= 4) return colors.strong;
  if (matchCount >= 2) return colors.accent;
  return colors.textMuted;
}

function computeTrendText(points: MatchHistoryPoint[], t: TranslateFn): string | null {
  if (points.length < 2) return null;

  const last5 = points.slice(-5);
  const previous = points.slice(-10, -5);

  if (previous.length === 0) return null;

  const avgRecent = last5.reduce((sum, p) => sum + p.matchCount, 0) / last5.length;
  const avgPrevious = previous.reduce((sum, p) => sum + p.matchCount, 0) / previous.length;

  if (avgPrevious === 0) {
    if (avgRecent > 0) return t('analytics.trendImproving');
    return t('analytics.trendSteady');
  }

  const change = ((avgRecent - avgPrevious) / avgPrevious) * 100;

  if (Math.abs(change) < 5) return t('analytics.trendSteady');
  if (change > 0) return t('analytics.trendImprovedPct', { pct: Math.round(change) });
  return t('analytics.trendDownPct', { pct: Math.round(Math.abs(change)) });
}

export const MatchHistoryChart = React.memo(function MatchHistoryChart({
  points,
}: MatchHistoryChartProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  if (points.length === 0) {
    return (
      <View style={{ marginTop: 16 }}>
        <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text, marginBottom: 12 }}>
          {t('analytics.matchHistory')}
        </Text>
        <Text style={{ fontSize: 13.5, color: colors.textSecondary }}>{t('analytics.noData')}</Text>
      </View>
    );
  }

  const visiblePoints = points.slice(-MAX_VISIBLE_POINTS);
  const trendText = computeTrendText(points, t);

  return (
    <View style={{ marginTop: 16 }}>
      <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text, marginBottom: 12 }}>
        {t('analytics.matchHistory')}
      </Text>

      <View
        style={{
          backgroundColor: colors.surface,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: colors.border,
          padding: 16,
        }}
      >
        {/* Bar chart */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end',
            height: MAX_BAR_HEIGHT,
            gap: 3,
          }}
        >
          {visiblePoints.map((point, idx) => {
            const barHeight =
              point.matchCount > 0
                ? Math.max((point.matchCount / MAX_MATCH) * MAX_BAR_HEIGHT, 4)
                : 2;

            return (
              <View
                key={`${point.drawNumber}-${idx}`}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                }}
              >
                <View
                  style={{
                    width: '70%',
                    height: barHeight,
                    backgroundColor: getBarColor(point.matchCount, colors),
                    borderRadius: 2,
                  }}
                />
              </View>
            );
          })}
        </View>

        {/* X-axis labels: show every 5th draw number */}
        <View style={{ flexDirection: 'row', gap: 3, marginTop: 4 }}>
          {visiblePoints.map((point, idx) => (
            <View key={`label-${point.drawNumber}-${idx}`} style={{ flex: 1, alignItems: 'center' }}>
              {idx % 5 === 0 ? (
                <Text
                  style={{
                    fontSize: 8.5,
                    color: colors.textMuted,
                    textAlign: 'center',
                    fontVariant: ['tabular-nums'],
                  }}
                  numberOfLines={1}
                >
                  {point.drawNumber}
                </Text>
              ) : (
                <View />
              )}
            </View>
          ))}
        </View>

        {/* Trend text */}
        {trendText && (
          <Text
            style={{
              fontSize: 12,
              color: colors.textSecondary,
              marginTop: 10,
              textAlign: 'center',
            }}
          >
            {trendText}
          </Text>
        )}
      </View>
    </View>
  );
});
