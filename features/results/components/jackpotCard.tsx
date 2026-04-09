import { View, Text, useColorScheme } from 'react-native';
import { C } from '@/constants/Colors';

interface JackpotCardProps {
  jackpot: number | null;
  drawNumber: string | null;
  displayDate: string | null;
  isLoading: boolean;
}

function formatJackpot(amount: number): string {
  return new Intl.NumberFormat('he-IL', {
    style: 'currency',
    currency: 'ILS',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function JackpotCard({ jackpot, drawNumber, displayDate, isLoading }: JackpotCardProps) {
  const isDark = useColorScheme() === 'dark';

  if (isLoading) {
    return <JackpotCardSkeleton />;
  }

  if (jackpot === null) return null;

  return (
    <View
      style={{
        backgroundColor: isDark ? C.surfaceDark : C.surface,
        borderRadius: 16,
        padding: 20,
        marginBottom: 16,
        ...(isDark
          ? { borderWidth: 1, borderColor: C.borderDark }
          : {
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.1,
              shadowRadius: 8,
              elevation: 3,
            }),
      }}
    >
      <Text style={{ fontSize: 14, fontWeight: '600', color: isDark ? '#9CA3AF' : C.textSecondary, marginBottom: 4 }}>
        Next Jackpot
      </Text>
      <Text
        style={{
          fontFamily: 'Courier',
          fontSize: 42,
          fontWeight: '700',
          color: isDark ? C.primaryDark : C.primary,
          lineHeight: 48,
        }}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {formatJackpot(jackpot)}
      </Text>
      {(drawNumber || displayDate) && (
        <Text style={{ fontSize: 13, color: isDark ? '#6B7280' : C.textMuted, marginTop: 6 }}>
          {drawNumber ? `Draw #${drawNumber}` : ''}{drawNumber && displayDate ? ' · ' : ''}{displayDate ?? ''}
        </Text>
      )}
    </View>
  );
}

function JackpotCardSkeleton() {
  const isDark = useColorScheme() === 'dark';

  return (
    <View
      testID="jackpot-skeleton"
      style={{
        backgroundColor: isDark ? C.surfaceDark : C.surface,
        borderRadius: 16,
        padding: 20,
        marginBottom: 16,
        ...(isDark ? { borderWidth: 1, borderColor: C.borderDark } : {}),
      }}
    >
      <View style={{ width: 100, height: 14, borderRadius: 4, backgroundColor: isDark ? '#2D2D3A' : '#E5E7EB', marginBottom: 8 }} />
      <View style={{ width: 200, height: 42, borderRadius: 6, backgroundColor: isDark ? '#2D2D3A' : '#E5E7EB', marginBottom: 8 }} />
      <View style={{ width: 140, height: 13, borderRadius: 4, backgroundColor: isDark ? '#2D2D3A' : '#E5E7EB' }} />
    </View>
  );
}
