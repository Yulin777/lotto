import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Lock } from 'lucide-react-native';
import { router } from 'expo-router';
import { useTheme } from '@/lib/theme';
import { useTranslation } from '@/lib/i18n';

interface ProGateProps {
  children: React.ReactNode;
  locked: boolean;
  feature?: string;
}

export function ProGate({ children, locked, feature }: ProGateProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  if (!locked) {
    return <>{children}</>;
  }

  return (
    <View style={{ position: 'relative', overflow: 'hidden', borderRadius: 16 }}>
      <View style={{ opacity: 0.25 }} pointerEvents="none">
        {children}
      </View>

      <Pressable
        onPress={() => router.push('/modal/upgrade')}
        accessibilityLabel={t('pro.upgradeFor', { feature: feature ?? t('pro.thisFeature') })}
        accessibilityRole="button"
        style={{
          position: 'absolute',
          top: 0,
          // eslint-disable-next-line lotto/no-physical-direction -- overlay covers the whole card, both edges
          left: 0,
          // eslint-disable-next-line lotto/no-physical-direction -- overlay covers the whole card, both edges
          right: 0,
          bottom: 0,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: colors.borderStrong,
          borderRadius: 16,
          backgroundColor: colors.bg + 'CC',
        }}
      >
        <View style={{ alignItems: 'center', gap: 8 }}>
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Lock size={17} color={colors.accent} />
          </View>
          <Text style={{ color: colors.text, fontWeight: '600', fontSize: 14 }}>
            {t('pro.feature')}
          </Text>
          {feature && (
            <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>{feature}</Text>
          )}
        </View>
      </Pressable>
    </View>
  );
}
