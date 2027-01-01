import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { EmptyState } from './emptyState';

const mockNavigate = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate }),
}));

jest.mock('lucide-react-native', () => {
  const { View } = require('react-native');
  return { Bookmark: (props: any) => <View testID="bookmark-icon" {...props} /> };
});

describe('EmptyState', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
  });

  it('renders empty state message', async () => {
    const { getByText } = await render(<EmptyState />);
    expect(getByText('No sets yet')).toBeTruthy();
    expect(getByText('Tap Quick Pick or choose your own numbers to build your first set.')).toBeTruthy();
  });

  it('renders CTA button', async () => {
    const { getByText } = await render(<EmptyState />);
    expect(getByText('Go to Build')).toBeTruthy();
  });

  it('navigates to Build tab on CTA press', async () => {
    const { getByText } = await render(<EmptyState />);
    await fireEvent.press(getByText('Go to Build'));
    expect(mockNavigate).toHaveBeenCalledWith('/(tabs)');
  });
});
