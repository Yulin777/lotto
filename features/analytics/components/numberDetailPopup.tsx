import React, { useMemo } from 'react';
import { Modal, View, Text, Pressable } from 'react-native';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react-native';
import type { DrawResult } from '@/lib/types';

interface NumberDetailPopupProps {
  number: number | null;
  draws: DrawResult[];
  onClose: () => void;
}

const NUMBERS = Array.from({ length: 37 }, (_, i) => i + 1);

function getColorForPercentile(frequency: number, percentile: number): string {
  if (frequency === 0) return '#9CA3AF';
  if (percentile >= 0.8) return '#EF4444';
  if (percentile >= 0.6) return '#F97316';
  if (percentile >= 0.4) return '#EAB308';
  if (percentile >= 0.2) return '#6366F1';
  return '#312E81';
}

function computePercentile(
  targetNumber: number,
  draws: DrawResult[],
): { frequency: number; percentile: number } {
  const frequencies: Record<number, number> = {};
  for (const n of NUMBERS) frequencies[n] = 0;
  for (const draw of draws) {
    for (const n of draw.numbers) {
      frequencies[n] = (frequencies[n] ?? 0) + 1;
    }
  }

  const frequency = frequencies[targetNumber] ?? 0;
  // Rank-based percentile consistent with frequencyHeatmap.tsx
  const sorted = [...NUMBERS].sort(
    (a, b) => (frequencies[a] ?? 0) - (frequencies[b] ?? 0),
  );
  const rank = sorted.indexOf(targetNumber) + 1;
  const percentile = rank / NUMBERS.length;

  return { frequency, percentile };
}

type TrendDirection = 'up' | 'down' | 'flat';

function computeTrend(targetNumber: number, draws: DrawResult[]): TrendDirection {
  // Compare frequency in most recent 20 draws vs previous 20 draws
  const recent20 = draws.slice(0, 20);
  const previous20 = draws.slice(20, 40);

  if (previous20.length === 0) return 'flat';

  const recentCount = recent20.filter((d) => d.numbers.includes(targetNumber)).length;
  const previousCount = previous20.filter((d) => d.numbers.includes(targetNumber)).length;

  // Normalize by actual draw count for fair comparison
  const recentRate = recentCount / recent20.length;
  const previousRate = previousCount / previous20.length;

  if (recentRate > previousRate) return 'up';
  if (recentRate < previousRate) return 'down';
  return 'flat';
}

function formatDate(isoDate: string): string {
  const d = new Date(isoDate);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

interface AppearanceRow {
  drawNumber: number;
  dateFormatted: string;
}

export function NumberDetailPopup({ number, draws, onClose }: NumberDetailPopupProps) {
  const visible = number !== null;

  const { frequency, percentile, appearances, trend } = useMemo(() => {
    if (number === null) {
      return { frequency: 0, percentile: 0, appearances: [] as AppearanceRow[], trend: 'flat' as TrendDirection };
    }

    const { frequency: freq, percentile: pct } = computePercentile(number, draws);

    const matchingDraws = draws.filter((d) => d.numbers.includes(number));
    const last10: AppearanceRow[] = matchingDraws.slice(0, 10).map((d) => ({
      drawNumber: d.drawNumber,
      dateFormatted: formatDate(d.date),
    }));

    const trendDir = computeTrend(number, draws);

    return { frequency: freq, percentile: pct, appearances: last10, trend: trendDir };
  }, [number, draws]);

  const circleColor = getColorForPercentile(frequency, percentile);

  const TrendIcon =
    trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : Minus;
  const trendColor =
    trend === 'up' ? '#22C55E' : trend === 'down' ? '#EF4444' : '#9CA3AF';
  const trendLabel =
    trend === 'up' ? 'Trending up' : trend === 'down' ? 'Trending down' : 'No trend';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        style={{
          flex: 1,
          backgroundColor: '#00000080',
          alignItems: 'center',
          justifyContent: 'center',
        }}
        onPress={onClose}
        accessibilityLabel="Close number detail"
        accessibilityRole="button"
      >
        <Pressable
          style={{
            backgroundColor: '#1C1C24',
            borderRadius: 16,
            padding: 24,
            width: 300,
            maxHeight: '80%',
          }}
          // Prevent taps inside the card from closing the modal
          onPress={(e) => e.stopPropagation()}
        >
          {/* Number circle */}
          <View style={{ alignItems: 'center', marginBottom: 16 }}>
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: circleColor,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  color: frequency === 0 ? '#4B5563' : 'white',
                  fontVariant: ['tabular-nums'],
                  fontWeight: '600',
                  fontSize: 22,
                }}
              >
                {number}
              </Text>
            </View>

            {/* Trend indicator */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                marginTop: 8,
              }}
            >
              <TrendIcon size={16} color={trendColor} />
              <Text style={{ color: trendColor, fontSize: 12 }}>
                {trendLabel}
              </Text>
            </View>
          </View>

          {/* Last 10 appearances */}
          <Text
            style={{
              color: '#E5E7EB',
              fontSize: 14,
              fontWeight: '600',
              marginBottom: 8,
            }}
          >
            Last 10 Appearances
          </Text>

          {appearances.length === 0 ? (
            <Text style={{ color: '#6B7280', fontSize: 13, marginBottom: 12 }}>
              No appearances found
            </Text>
          ) : (
            <View style={{ marginBottom: 12 }}>
              {appearances.map((item) => (
                <Text
                  key={item.drawNumber}
                  style={{
                    color: '#D1D5DB',
                    fontSize: 13,
                    fontVariant: ['tabular-nums'],
                    fontWeight: '600',
                    paddingVertical: 3,
                  }}
                >
                  Draw #{item.drawNumber} — {item.dateFormatted}
                </Text>
              ))}
            </View>
          )}

          {/* Total count */}
          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: '#374151',
              paddingTop: 12,
            }}
          >
            <Text style={{ color: '#9CA3AF', fontSize: 13, textAlign: 'center' }}>
              Appeared {frequency} times total
            </Text>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
