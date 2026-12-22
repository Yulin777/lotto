import React from 'react';
import { View, Text } from 'react-native';
import { Check, Wifi, WifiOff } from 'lucide-react-native';
import type { SyncStatus } from '../useSyncSets';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

interface SyncIndicatorProps {
  status: SyncStatus;
}

export function SyncIndicator({ status }: SyncIndicatorProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  if (status === 'idle') return null;

  const config = {
    synced: { icon: Check, text: t('mySets.synced'), color: colors.success },
    syncing: { icon: Wifi, text: t('mySets.syncing'), color: colors.textMuted },
    offline: { icon: WifiOff, text: t('mySets.offline'), color: colors.textMuted },
  } as const;

  const { icon: Icon, text, color } = config[status];

  return (
    <View
      accessible
      accessibilityLabel={text}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 20, paddingVertical: 6 }}
    >
      <Icon size={12} color={color} />
      <Text style={{ fontSize: 12, color }}>{text}</Text>
    </View>
  );
}
