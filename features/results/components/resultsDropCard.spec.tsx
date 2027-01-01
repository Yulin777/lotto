import React from 'react';
import { render, act } from '@testing-library/react-native';
import { ResultsDropCard } from './resultsDropCard';
import type { DrawResult } from '@/lib/types';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light' },
}));

jest.mock('./confettiBurst', () => {
  const { View } = require('react-native');
  return {
    ConfettiBurst: ({ trigger }: { trigger: boolean }) => (
      <View testID={trigger ? 'confetti-active' : 'confetti-idle'} />
    ),
  };
});

const mockDraw: DrawResult = {
  drawNumber: 3900,
  date: '2026-04-01',
  time: '23:10',
  numbers: [3, 7, 14, 22, 29, 35],
  strongNumber: 5,
  totalPrizes: 1000000,
};

describe('ResultsDropCard', () => {
  it('renders all 7 number balls', async () => {
    const { getAllByText } = await render(<ResultsDropCard draw={mockDraw} />);
    // 6 regular numbers + 1 strong
    expect(getAllByText('3')).toHaveLength(1);
    expect(getAllByText('7')).toHaveLength(1);
    expect(getAllByText('14')).toHaveLength(1);
    expect(getAllByText('22')).toHaveLength(1);
    expect(getAllByText('29')).toHaveLength(1);
    expect(getAllByText('35')).toHaveLength(1);
    expect(getAllByText('5')).toHaveLength(1);
  });

  it('renders draw number and date', async () => {
    const { getByText } = await render(<ResultsDropCard draw={mockDraw} />);
    expect(getByText('Draw #3900')).toBeTruthy();
    expect(getByText('1 Apr 2026')).toBeTruthy();
  });

  it('renders total prizes', async () => {
    const { getByText } = await render(<ResultsDropCard draw={mockDraw} />);
    // Hebrew locale format
    expect(getByText(/1,000,000/)).toBeTruthy();
  });

  it('does not render confetti initially', async () => {
    const { getByTestId } = await render(<ResultsDropCard draw={mockDraw} />);
    expect(getByTestId('confetti-idle')).toBeTruthy();
  });

  it('calls onAnimationComplete callback', async () => {
    jest.useFakeTimers();
    const onComplete = jest.fn();
    await render(<ResultsDropCard draw={mockDraw} onAnimationComplete={onComplete} />);

    // Fast-forward past all animation delays
    await act(() => {
      jest.advanceTimersByTime(10000);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });
});
