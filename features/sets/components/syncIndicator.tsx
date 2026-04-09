import React from 'react';
import { View, Text } from 'react-native';
import { Check, Wifi, WifiOff } from 'lucide-react-native';
import type { SyncStatus } from '../useSyncSets';

interface SyncIndicatorProps {
  status: SyncStatus;
}

export function SyncIndicator({ status }: SyncIndicatorProps) {
  if (status === 'idle') return null;

  const config = {
    synced: { icon: Check, text: 'All sets synced', color: '#22C55E' },
    syncing: { icon: Wifi, text: 'Syncing...', color: '#9CA3AF' },
    offline: { icon: WifiOff, text: 'Offline — changes will sync', color: '#9CA3AF' },
  } as const;

  const { icon: Icon, text, color } = config[status];

  return (
    <View
      accessible
      accessibilityLabel={text}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 6 }}
    >
      <Icon size={12} color={color} />
      <Text style={{ fontSize: 11, color }}>{text}</Text>
    </View>
  );
}
