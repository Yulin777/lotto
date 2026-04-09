import { View, Text, useColorScheme } from 'react-native';
import { C } from '@/constants/Colors';
import type { DrawResult } from '@/lib/types';

interface DrawCardProps {
  draw: DrawResult;
}

function ResultBall({ value, variant = 'regular' }: { value: number; variant?: 'regular' | 'strong' }) {
  const isDark = useColorScheme() === 'dark';
  const bg = variant === 'strong'
    ? (isDark ? C.strongDark : C.strong)
    : (isDark ? C.primaryDark : C.primary);

  return (
    <View
      style={{
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ fontFamily: 'Courier', fontSize: 14, fontWeight: '600', color: '#FFFFFF' }}>
        {value}
      </Text>
    </View>
  );
}

function formatDate(isoDate: string): string {
  const d = new Date(isoDate + 'T00:00:00');
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatPrizes(amount: number): string {
  return new Intl.NumberFormat('he-IL', {
    style: 'currency',
    currency: 'ILS',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function DrawCard({ draw }: DrawCardProps) {
  const isDark = useColorScheme() === 'dark';

  return (
    <View
      style={{
        backgroundColor: isDark ? C.surfaceDark : C.surface,
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        ...(isDark
          ? { borderWidth: 1, borderColor: C.borderDark }
          : {
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: 0.08,
              shadowRadius: 4,
              elevation: 2,
            }),
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
        <Text style={{ fontFamily: 'Courier', fontWeight: '700', fontSize: 16, color: isDark ? '#F0F0F5' : C.text }}>
          #{draw.drawNumber}
        </Text>
        <Text style={{ fontSize: 14, color: isDark ? '#9CA3AF' : C.textSecondary }}>
          {formatDate(draw.date)}
        </Text>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        {draw.numbers.map((n) => (
          <ResultBall key={n} value={n} />
        ))}
        <View style={{ width: 8 }} />
        <ResultBall value={draw.strongNumber} variant="strong" />
      </View>

      {draw.totalPrizes > 0 && (
        <Text style={{ fontSize: 13, color: isDark ? '#9CA3AF' : C.textSecondary, marginTop: 10 }}>
          {formatPrizes(draw.totalPrizes)}
        </Text>
      )}
    </View>
  );
}
