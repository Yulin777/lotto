import { View, Text } from 'react-native';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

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
  const { colors } = useTheme();
  const { t } = useTranslation();

  if (isLoading) {
    return <JackpotCardSkeleton />;
  }

  if (jackpot === null) return null;

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: colors.border,
        padding: 20,
        marginBottom: 20,
      }}
    >
      <Text
        style={{
          fontSize: 12,
          fontWeight: '600',
          letterSpacing: 0.6,
          textTransform: 'uppercase',
          color: colors.textMuted,
          marginBottom: 6,
        }}
      >
        {t('results.nextJackpot')}
      </Text>
      <Text
        style={{
          fontSize: 38,
          fontWeight: '700',
          letterSpacing: -1,
          fontVariant: ['tabular-nums'],
          color: colors.text,
          lineHeight: 44,
        }}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {formatJackpot(jackpot)}
      </Text>
      {(drawNumber || displayDate) && (
        <Text
          style={{
            fontSize: 13,
            color: colors.textSecondary,
            fontVariant: ['tabular-nums'],
            marginTop: 8,
          }}
        >
          {drawNumber ? t('common.drawNumber', { number: drawNumber }) : ''}{drawNumber && displayDate ? ' · ' : ''}{displayDate ?? ''}
        </Text>
      )}
    </View>
  );
}

function JackpotCardSkeleton() {
  const { colors } = useTheme();

  return (
    <View
      testID="jackpot-skeleton"
      style={{
        backgroundColor: colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: colors.border,
        padding: 20,
        marginBottom: 20,
      }}
    >
      <View style={{ width: 90, height: 12, borderRadius: 4, backgroundColor: colors.skeleton, marginBottom: 10 }} />
      <View style={{ width: 200, height: 38, borderRadius: 6, backgroundColor: colors.skeleton, marginBottom: 10 }} />
      <View style={{ width: 140, height: 13, borderRadius: 4, backgroundColor: colors.skeleton }} />
    </View>
  );
}
