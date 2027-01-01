import React from 'react';
import { render } from '@testing-library/react-native';
import { RevealCard } from './revealCard';
import { MAX_FONT_SCALE } from '@/lib/textScale';
import type { LottoSet, Match } from '../../../lib/types';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'Light', Medium: 'Medium', Heavy: 'Heavy' },
}));

jest.mock('expo-crypto', () => ({
  randomUUID: () => 'mock-uuid',

  getRandomValues: <T extends ArrayBufferView | null>(array: T) => globalThis.crypto.getRandomValues(array as never) as T,}));

jest.mock('../../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: () => Promise.resolve({ data: { session: null } }) },
    from: () => ({
      update: () => ({ eq: () => Promise.resolve({ error: null }) }),
    }),
  },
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
  revealed: false,
  createdAt: '2026-04-06T12:00:00.000Z',
};

const reanimated = require('react-native-reanimated');

describe('RevealCard', () => {
  it('renders with reveal-card testID', async () => {
    const onComplete = jest.fn();
    const { getByTestId } = await render(
      <RevealCard set={mockSet} match={mockMatch} onComplete={onComplete} />,
    );
    expect(getByTestId('reveal-card')).toBeTruthy();
  });

  it('renders all numbers', async () => {
    const onComplete = jest.fn();
    const { getByText } = await render(
      <RevealCard set={mockSet} match={mockMatch} onComplete={onComplete} />,
    );
    // Numbers should be visible (in mocked reanimated, opacity resolves immediately)
    for (const n of mockSet.numbers) {
      expect(getByText(String(n))).toBeTruthy();
    }
  });

  it('renders strong number', async () => {
    const onComplete = jest.fn();
    const { getByText } = await render(
      <RevealCard set={mockSet} match={mockMatch} onComplete={onComplete} />,
    );
    expect(getByText(String(mockSet.strongNumber))).toBeTruthy();
  });

  it('renders summary text', async () => {
    const onComplete = jest.fn();
    const { getByTestId } = await render(
      <RevealCard set={mockSet} match={mockMatch} onComplete={onComplete} />,
    );
    expect(getByTestId('reveal-summary')).toBeTruthy();
  });

  it('renders draw number in header', async () => {
    const onComplete = jest.fn();
    const { getByText } = await render(
      <RevealCard set={mockSet} match={mockMatch} onComplete={onComplete} />,
    );
    expect(getByText('Draw #3900')).toBeTruthy();
  });

  it('renders source badge', async () => {
    const onComplete = jest.fn();
    const { getByText } = await render(
      <RevealCard set={mockSet} match={mockMatch} onComplete={onComplete} />,
    );
    expect(getByText('Manual')).toBeTruthy();
  });

  it('calls onComplete immediately when reduce motion is enabled', async () => {
    const original = reanimated.useReducedMotion;
    reanimated.useReducedMotion = () => true;
    try {
      const onComplete = jest.fn();
      await render(
        <RevealCard set={mockSet} match={mockMatch} onComplete={onComplete} />,
      );
      expect(onComplete).toHaveBeenCalledWith('set-1', 'match-1');
    } finally {
      reanimated.useReducedMotion = original;
    }
  });

  it('calls onComplete on unmount if not already called', async () => {
    const onComplete = jest.fn();
    const { unmount } = await render(
      <RevealCard set={mockSet} match={mockMatch} onComplete={onComplete} />,
    );
    // In mocked reanimated, withDelay/withTiming resolve instantly,
    // but setTimeout callbacks haven't fired yet
    onComplete.mockClear();
    await unmount();
    // fireComplete should be called in cleanup
    expect(onComplete).toHaveBeenCalledWith('set-1', 'match-1');
  });
});

// The reveal card is a fixed layout with tabular numbers; it caps the OS scale
// so a 200% setting cannot push the numbers out of their row (#92).
it('caps the OS font scale on the numbers', async () => {
  const { container } = await render(
    <RevealCard set={mockSet} match={mockMatch} onComplete={jest.fn()} />,
  );

  // v14 renders host elements only, so the walk is over host nodes; Text is one.
  const texts = container.queryAll((n) => (n.type as unknown as string) === 'Text');
  const capped = texts.filter((n) => n.props.maxFontSizeMultiplier === MAX_FONT_SCALE);
  expect(capped.length).toBeGreaterThan(0);
});
