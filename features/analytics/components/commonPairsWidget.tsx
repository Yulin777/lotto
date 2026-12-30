import { useTranslation } from '@/lib/i18n';
import React from 'react';
import { View, Text } from 'react-native';
import { WidgetHeader } from './cardInfoButton';
import { computeCommonPairs } from '@/lib/analyticsCompute';
import type { DrawResult } from '@/lib/types';
import type { PairEntry } from '../types';
import { useTheme } from '@/lib/theme';

interface CommonPairsWidgetProps {
  pairs?: PairEntry[];
  draws?: DrawResult[];
}

function PairBadge({ pair }: { pair: PairEntry }) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: colors.surface,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: colors.border,
        paddingVertical: 12,
        paddingHorizontal: 14,
      }}
    >
      <View style={{ flexDirection: 'row', direction: 'ltr', width: 58 }}>
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1,
          }}
        >
          <Text
            style={{
              color: colors.primaryText,
              fontSize: 13,
              fontWeight: '600',
              fontVariant: ['tabular-nums'],
            }}
          >
            {String(pair.a).padStart(2, '0')}
          </Text>
        </View>
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: colors.accent,
            alignItems: 'center',
            justifyContent: 'center',
            // eslint-disable-next-line lotto/no-physical-direction -- pair circles are a forced-LTR row (direction ltr)
            marginLeft: -10,
            borderWidth: 2.5,
            borderColor: colors.surface,
          }}
        >
          <Text
            style={{
              color: '#FFFFFF',
              fontSize: 13,
              fontWeight: '600',
              fontVariant: ['tabular-nums'],
            }}
          >
            {String(pair.b).padStart(2, '0')}
          </Text>
        </View>
      </View>

      <View>
        <Text
          style={{
            fontSize: 17,
            fontWeight: '600',
            fontVariant: ['tabular-nums'],
            color: colors.text,
          }}
        >
          {pair.count}x
        </Text>
        <Text style={{ fontSize: 11, color: colors.textMuted }}>{t('analytics.together')}</Text>
      </View>
    </View>
  );
}

export const CommonPairsWidget = React.memo(function CommonPairsWidget({
  pairs: propPairs,
  draws,
}: CommonPairsWidgetProps) {
  const { t } = useTranslation();
  const pairs = propPairs ?? (draws ? computeCommonPairs(draws, 4) : []);
  if (pairs.length === 0) return null;

  return (
    <View>
      <WidgetHeader
        title={t('analytics.commonPairs')}
        description={t('analytics.commonPairsDesc')}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {pairs.map((pair) => (
          <View key={`${pair.a}-${pair.b}`} style={{ flex: 1, minWidth: '44%' }}>
            <PairBadge pair={pair} />
          </View>
        ))}
      </View>
    </View>
  );
});
