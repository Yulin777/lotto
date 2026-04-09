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
        borderRadius: 8,
        borderWidth: 1,
        borderColor: isActive ? 'rgba(124, 58, 237, 0.3)' : '#2D2D3A',
        paddingHorizontal: 14,
        paddingVertical: 10,
        gap: 6,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1 }}>
          {isActive && <Zap size={11} color="#7C3AED" fill="#7C3AED" />}
          <Text
            style={{
              color: isActive ? '#E0E0E8' : '#8B8B9A',
              fontSize: 13,
              fontWeight: '500',
              letterSpacing: 0.1,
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
          style={{ padding: 2 }}
        >
          <Info size={13} color={showTooltip ? '#A78BFA' : '#555'} />
        </Pressable>
      </View>
      {showTooltip && (
        <Text
          style={{
            color: '#888',
            fontSize: 11.5,
            lineHeight: 16,
          }}
        >
          {description}
        </Text>
      )}
      {children}
    </View>
  );
}
