import { View, Text } from 'react-native';
import type { DrawResult } from '@/lib/types';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

interface DrawCardProps {
  draw: DrawResult;
}

function ResultBall({ value, variant = 'regular' }: { value: number; variant?: 'regular' | 'strong' }) {
  const { colors } = useTheme();
  const isStrong = variant === 'strong';

  return (
    <View
      style={{
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: isStrong ? colors.strong : colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          fontSize: 13.5,
          fontWeight: '600',
          fontVariant: ['tabular-nums'],
          color: isStrong ? colors.strongText : colors.primaryText,
        }}
      >
        {value}
      </Text>
    </View>
  );
}

function formatDate(isoDate: string, locale: string = 'en-GB'): string {
  const d = new Date(isoDate + 'T00:00:00');
  return d.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatPrizes(amount: number): string {
  return new Intl.NumberFormat('he-IL', {
    style: 'currency',
    currency: 'ILS',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function DrawCard({ draw }: DrawCardProps) {
  const { colors } = useTheme();
  const { t, dateLocale } = useTranslation();

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: colors.border,
        padding: 16,
        marginBottom: 10,
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <Text
          style={{
            fontWeight: '600',
            fontSize: 14.5,
            fontVariant: ['tabular-nums'],
            color: colors.text,
          }}
        >
          {t('common.drawNumber', { number: draw.drawNumber })}
        </Text>
        <Text style={{ fontSize: 13, color: colors.textSecondary, fontVariant: ['tabular-nums'] }}>
          {formatDate(draw.date, dateLocale)}
        </Text>
      </View>

      <View style={{ flexDirection: 'row', direction: 'ltr', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        {draw.numbers.map((n) => (
          <ResultBall key={n} value={n} />
        ))}
        <View
          style={{
            width: 3,
            height: 3,
            borderRadius: 1.5,
            backgroundColor: colors.textMuted,
            marginHorizontal: 2,
          }}
        />
        <ResultBall value={draw.strongNumber} variant="strong" />
      </View>

      {draw.totalPrizes > 0 && (
        <Text
          style={{
            fontSize: 12.5,
            color: colors.textSecondary,
            fontVariant: ['tabular-nums'],
            marginTop: 12,
          }}
        >
          {t('results.totalPrizes', { amount: formatPrizes(draw.totalPrizes) })}
        </Text>
      )}
    </View>
  );
}
