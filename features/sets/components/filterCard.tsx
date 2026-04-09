import React from 'react';
import { View, Text } from 'react-native';

interface FilterCardProps {
  name: string;
  description: string;
  isActive: boolean;
  children: React.ReactNode;
}

export function FilterCard({ name, description, isActive, children }: FilterCardProps) {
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
      <Text
        style={{
          color: isActive ? '#F0F0F5' : '#9CA3AF',
          fontSize: 15,
          fontWeight: '600',
        }}
      >
        {isActive ? '\u26A1 ' : ''}
        {name}
      </Text>
      <Text
        style={{
          color: '#6B7280',
          fontSize: 13,
          lineHeight: 18,
        }}
      >
        {description}
      </Text>
      {children}
    </View>
  );
}
