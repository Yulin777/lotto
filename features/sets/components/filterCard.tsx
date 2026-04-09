import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Zap, Info } from 'lucide-react-native';

interface FilterCardProps {
  name: string;
  description: string;
  isActive: boolean;
  children: React.ReactNode;
}

export function FilterCard({ name, description, isActive, children }: FilterCardProps) {
  const [showTooltip, setShowTooltip] = useState(false);

  return (
    <View
      style={{
        backgroundColor: '#1C1C24',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: isActive ? 'rgba(124, 58, 237, 0.4)' : '#2D2D3A',
        padding: 16,
        gap: 8,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
          {isActive && <Zap size={14} color="#7C3AED" fill="#7C3AED" />}
          <Text
            style={{
              color: isActive ? '#F0F0F5' : '#9CA3AF',
              fontSize: 15,
              fontWeight: '600',
            }}
          >
            {name}
          </Text>
        </View>
        <Pressable
          onPress={() => setShowTooltip((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={`Info about ${name}`}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={{ padding: 4 }}
        >
          <Info size={16} color={showTooltip ? '#A78BFA' : '#6B7280'} />
        </Pressable>
      </View>
      {showTooltip && (
        <View
          style={{
            backgroundColor: '#2D2D3A',
            borderRadius: 8,
            padding: 10,
          }}
        >
          <Text
            style={{
              color: '#D1D5DB',
              fontSize: 13,
              lineHeight: 18,
            }}
          >
            {description}
          </Text>
        </View>
      )}
      {children}
    </View>
  );
}
