import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { SetCard } from './setCard';
import type { LottoSet } from '../../../lib/types';

jest.mock('lucide-react-native', () => {
  const { View } = require('react-native');
  return {
    Pin: (props: any) => <View testID="pin-icon" {...props} />,
    Sparkles: (props: any) => <View testID="sparkles-icon" {...props} />,
    Trash2: (props: any) => <View testID="trash-icon" {...props} />,
  };
});

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'Light', Medium: 'Medium' },
}));

const mockSet: LottoSet = {
  id: 'test-id',
  userId: 'user-1',
  numbers: [3, 7, 14, 21, 28, 35],
  strongNumber: 5,
  setSize: 6,
  isDoubleLotto: false,
  isPinned: false,
  source: 'manual',
  filterConfig: null,
  createdAt: '2026-04-06T12:00:00.000Z',
};

describe('SetCard', () => {
  it('renders all numbers and strong number', () => {
    const { getByText } = render(<SetCard set={mockSet} />);
    for (const n of mockSet.numbers) {
      expect(getByText(String(n))).toBeTruthy();
    }
    expect(getByText(String(mockSet.strongNumber))).toBeTruthy();
  });

  it('shows Manual source badge for manual sets', () => {
    const { getByText } = render(<SetCard set={mockSet} />);
    expect(getByText('Manual')).toBeTruthy();
  });

  it('shows Quick Pick source badge for quick_pick sets', () => {
    const { getByText } = render(
      <SetCard set={{ ...mockSet, source: 'quick_pick' }} />,
    );
    expect(getByText('Quick Pick')).toBeTruthy();
  });

  it('renders formatted date', () => {
    const { getByText } = render(<SetCard set={mockSet} />);
    expect(getByText('Apr 6, 2026')).toBeTruthy();
  });

  it('shows pin indicator when isPinned', () => {
    const { getByTestId } = render(
      <SetCard set={{ ...mockSet, isPinned: true }} />,
    );
    expect(getByTestId('pin-icon')).toBeTruthy();
  });

  it('does not show pin indicator when not pinned', () => {
    const { queryByTestId } = render(<SetCard set={mockSet} />);
    expect(queryByTestId('pin-icon')).toBeNull();
  });

  it('calls onTogglePin when Pin is selected from context menu', () => {
    const onTogglePin = jest.fn();
    const { getByA11yHint, getByText } = render(
      <SetCard set={mockSet} onTogglePin={onTogglePin} onDelete={jest.fn()} />,
    );
    fireEvent(getByA11yHint('Long press for options'), 'longPress');
    fireEvent.press(getByText('Pin to top'));
    expect(onTogglePin).toHaveBeenCalledWith('test-id');
  });

  it('calls onDelete when Delete is selected from context menu', () => {
    const onDelete = jest.fn();
    const { getByA11yHint, getByText } = render(
      <SetCard set={mockSet} onTogglePin={jest.fn()} onDelete={onDelete} />,
    );
    fireEvent(getByA11yHint('Long press for options'), 'longPress');
    fireEvent.press(getByText('Delete'));
    expect(onDelete).toHaveBeenCalledWith('test-id');
  });

  it('shows Unpin text for pinned sets in context menu', () => {
    const { getByA11yHint, getByText } = render(
      <SetCard set={{ ...mockSet, isPinned: true }} onTogglePin={jest.fn()} onDelete={jest.fn()} />,
    );
    fireEvent(getByA11yHint('Long press for options'), 'longPress');
    expect(getByText('Unpin')).toBeTruthy();
  });
});
