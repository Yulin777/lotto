import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { PostRevealCard } from './postRevealCard';
import type { LottoSet, Match } from '../../../lib/types';

const mockNavigate = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate }),
}));

const mockSet: LottoSet = {
  id: 'set-1',
  userId: 'user-1',
  numbers: [1, 7, 14, 21, 28, 35],
  strongNumber: 3,
  setSize: 6,
  isDoubleLotto: false,
  isPinned: false,
  source: 'manual',
  filterConfig: null,
  createdAt: '2026-04-06T12:00:00.000Z',
};

const mockMatch: Match = {
  id: 'match-1',
  setId: 'set-1',
  drawNumber: 3900,
  matchedNumbers: [7, 21, 35],
  strongMatched: true,
  bestMatchCount: 3,
  bestCombination: null,
  percentile: 97,
  revealed: true,
  createdAt: '2026-04-06T12:00:00.000Z',
};

beforeEach(() => {
  mockNavigate.mockClear();
});

describe('PostRevealCard', () => {
  it('renders with post-reveal-card testID', async () => {
    const { getByTestId } = await render(
      <PostRevealCard set={mockSet} match={mockMatch} />,
    );
    expect(getByTestId('post-reveal-card')).toBeTruthy();
  });

  it('renders all numbers', async () => {
    const { getByText } = await render(
      <PostRevealCard set={mockSet} match={mockMatch} />,
    );
    for (const n of mockSet.numbers) {
      expect(getByText(String(n))).toBeTruthy();
    }
  });

  it('renders strong number', async () => {
    const { getByText } = await render(
      <PostRevealCard set={mockSet} match={mockMatch} />,
    );
    expect(getByText(String(mockSet.strongNumber))).toBeTruthy();
  });

  it('renders summary text with percentile', async () => {
    const { getByTestId } = await render(
      <PostRevealCard set={mockSet} match={mockMatch} />,
    );
    const summary = getByTestId('post-reveal-summary');
    expect(summary).toBeTruthy();
  });

  it('renders draw number in header', async () => {
    const { getByText } = await render(
      <PostRevealCard set={mockSet} match={mockMatch} />,
    );
    expect(getByText('Draw #3900')).toBeTruthy();
  });

  it('shows "Build a New Set" CTA for manual source', async () => {
    const { getByText } = await render(
      <PostRevealCard set={mockSet} match={mockMatch} />,
    );
    expect(getByText('Build a New Set')).toBeTruthy();
  });

  it('shows "Build a New Set" CTA for quick_pick source', async () => {
    const qpSet = { ...mockSet, source: 'quick_pick' as const };
    const { getByText } = await render(
      <PostRevealCard set={qpSet} match={mockMatch} />,
    );
    expect(getByText('Build a New Set')).toBeTruthy();
  });

  it('shows "Refine Your Filters" CTA for smart_pick source', async () => {
    const spSet = { ...mockSet, source: 'smart_pick' as const };
    const { getByText } = await render(
      <PostRevealCard set={spSet} match={mockMatch} />,
    );
    expect(getByText('Refine Your Filters')).toBeTruthy();
  });

  it('navigates to build tab on CTA press', async () => {
    const { getByTestId } = await render(
      <PostRevealCard set={mockSet} match={mockMatch} />,
    );
    await fireEvent.press(getByTestId('post-reveal-cta'));
    expect(mockNavigate).toHaveBeenCalledWith('/(tabs)');
  });
});
