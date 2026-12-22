import { useTranslation } from '@/lib/i18n';
import { View, Text } from 'react-native';
import { WidgetHeader } from './cardInfoButton';
import type { OverdueEntry } from '../useOverdueData';
import { useTheme } from '@/lib/theme';

interface OverdueWidgetProps {
  entries: OverdueEntry[];
}

export function OverdueWidget({ entries }: OverdueWidgetProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const top4 = entries.slice(0, 4);

  return (
    <View>
      <WidgetHeader
        title={t('analytics.overdue')}
        description={t('analytics.overdueDesc')}
      />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {top4.map((entry, i) => (
          <View
            key={entry.number}
            accessible
            accessibilityLabel={Number.isFinite(entry.daysSince) ? t('analytics.overdueA11y', { number: entry.number, count: entry.daysSince }) : t('build.numberA11y', { number: entry.number })}
            style={{
              flex: 1,
              backgroundColor: colors.surface,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: i === 0 ? colors.borderStrong : colors.border,
              paddingVertical: 14,
              alignItems: 'center',
            }}
          >
            <Text
              style={{
                fontSize: 24,
                fontWeight: '600',
                color: colors.text,
                fontVariant: ['tabular-nums'],
                letterSpacing: -0.5,
              }}
            >
              {String(entry.number).padStart(2, '0')}
            </Text>
            <Text
              style={{
                fontSize: 11.5,
                color: i === 0 ? colors.strong : colors.textSecondary,
                fontWeight: '500',
                fontVariant: ['tabular-nums'],
                marginTop: 3,
              }}
            >
              {Number.isFinite(entry.daysSince)
                ? t('analytics.daysShort', { count: entry.daysSince })
                : t('analytics.drawsShort', { count: entry.drawsSince ?? 0 })}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
