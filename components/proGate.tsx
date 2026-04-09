import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Lock } from 'lucide-react-native';
import { router } from 'expo-router';

interface ProGateProps {
  children: React.ReactNode;
  locked: boolean; // whether this content is gated
  feature?: string; // e.g. "Full analytics history"
}

export function ProGate({ children, locked, feature }: ProGateProps) {
  if (!locked) {
    return <>{children}</>;
  }

  return (
    <View style={{ position: 'relative', overflow: 'hidden', borderRadius: 12 }}>
      {/* Blurred content */}
      <View style={{ opacity: 0.3 }} pointerEvents="none">
        {children}
      </View>

      {/* Overlay */}
      <Pressable
        onPress={() => {
          router.push('/modal/upgrade');
        }}
        accessibilityLabel={`Upgrade to Pro for ${feature ?? 'this feature'}`}
        accessibilityRole="button"
        style={{
          position: 'absolute',
          top: 0, left: 0, right: 0, bottom: 0,
          alignItems: 'center',
          justifyContent: 'center',
          // Gradient border simulation: purple border
          borderWidth: 1,
          borderColor: '#7C3AED',
          borderRadius: 12,
          backgroundColor: 'rgba(124, 58, 237, 0.05)',
        }}
      >
        <View style={{ alignItems: 'center', gap: 8 }}>
          <View
            style={{
              width: 40, height: 40, borderRadius: 20,
              backgroundColor: '#7C3AED',
              alignItems: 'center', justifyContent: 'center',
            }}
          >
            <Lock size={20} color="white" />
          </View>
          <Text style={{ color: '#7C3AED', fontWeight: '600', fontSize: 14 }}>
            Pro
          </Text>
          {feature && (
            <Text style={{ color: '#9CA3AF', fontSize: 12, textAlign: 'center' }}>
              {feature}
            </Text>
          )}
        </View>
      </Pressable>
    </View>
  );
}
