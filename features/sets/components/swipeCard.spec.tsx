import React from 'react';
import { render } from '@testing-library/react-native';
import { SwipeCard } from './swipeCard';
import type { FilteredSet } from '../types';

jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'Success' },
}));

jest.mock('lucide-react-native', () => {
  const { View } = require('react-native');
  return {
    Sparkles: (props: any) => <View testID="sparkles-icon" {...props} />,
  };
});

jest.mock('react-native-gesture-handler', () => {
  const { View } = require('react-native');
  const chain: any = {
    activeOffsetX: () => chain,
    onUpdate: () => chain,
    onEnd: () => chain,
  };
  return {
    Gesture: { Pan: () => chain },
    GestureDetector: ({ children }: any) => <View testID="gesture-detector">{children}</View>,
  };
});

const mockSet: FilteredSet = {
  numbers: [3, 11, 19, 24, 30, 37],
  strongNumber: 6,
  appliedFilters: 4,
};

describe('SwipeCard', () => {
  it('renders index, filter count, numbers, strong number, and swipe labels', () => {
    const { getByText } = render(
      <SwipeCard
        set={mockSet}
        index={0}
        total={5}
        onSave={jest.fn()}
        onDismiss={jest.fn()}
      />,
    );

    expect(getByText('1 / 5')).toBeTruthy();
    expect(getByText('4 filters')).toBeTruthy();
    for (const n of mockSet.numbers) {
      expect(getByText(String(n))).toBeTruthy();
    }
    expect(getByText('6')).toBeTruthy();
    expect(getByText('Save')).toBeTruthy();
    expect(getByText('Dismiss')).toBeTruthy();
  });

  it('accepts canSave={false} without error', () => {
    const { getByText } = render(
      <SwipeCard
        set={mockSet}
        index={2}
        total={5}
        canSave={false}
        onSave={jest.fn()}
        onDismiss={jest.fn()}
      />,
    );

    expect(getByText('3 / 5')).toBeTruthy();
  });
});
