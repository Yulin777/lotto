import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { PreRevealCard } from './preRevealCard';
import type { LottoSet, Match } from '@/lib/types';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light' },
}));

const sampleSet: LottoSet = {
  id: 'set-1',
  userId: 'user-1',
  numbers: [3, 7, 15, 22, 29, 34],
  strongNumber: 5,
  setSize: 6,
  isDoubleLotto: false,
  isPinned: false,
  source: 'manual',
  filterConfig: null,
  createdAt: '2026-04-01T10:00:00Z',
};

const sampleMatch: Match = {
  id: 'match-1',
  setId: 'set-1',
  drawNumber: 3907,
  matchedNumbers: [3, 7, 15],
  strongMatched: true,
  bestMatchCount: 3,
  bestCombination: null,
  percentile: 98,
  revealed: false,
  createdAt: '2026-04-01T23:30:00Z',
};

describe('PreRevealCard', () => {
  it('renders "?" placeholders for all numbers', async () => {
    const { getAllByText } = await render(
      <PreRevealCard set={sampleSet} match={sampleMatch} onReveal={jest.fn()} />,
    );

    // 6 regular + 1 strong = 7 "?" characters
    expect(getAllByText('?').length).toBe(7);
  });

  it('renders "Tap to reveal" text', async () => {
    const { getByText } = await render(
      <PreRevealCard set={sampleSet} match={sampleMatch} onReveal={jest.fn()} />,
    );

    expect(getByText('Tap to reveal')).toBeTruthy();
  });

  it('shows draw number', async () => {
    const { getByText } = await render(
      <PreRevealCard set={sampleSet} match={sampleMatch} onReveal={jest.fn()} />,
    );

    expect(getByText('Draw #3907')).toBeTruthy();
  });

  it('calls onReveal with setId and match when tapped', async () => {
    const onReveal = jest.fn();
    const { getByTestId } = await render(
      <PreRevealCard set={sampleSet} match={sampleMatch} onReveal={onReveal} />,
    );

    await fireEvent.press(getByTestId('pre-reveal-card'));

    expect(onReveal).toHaveBeenCalledWith('set-1', sampleMatch);
  });

  it('shows source label for quick pick', async () => {
    const quickPickSet = { ...sampleSet, source: 'quick_pick' as const };
    const { getByText } = await render(
      <PreRevealCard set={quickPickSet} match={sampleMatch} onReveal={jest.fn()} />,
    );

    expect(getByText('Quick Pick')).toBeTruthy();
  });

  it('renders 7 placeholders for systematic set (6 regular + 1 strong)', async () => {
    const systematicSet = { ...sampleSet, numbers: [1, 2, 3, 4, 5, 6, 7, 8], setSize: 8 as const };
    const { getAllByText } = await render(
      <PreRevealCard set={systematicSet} match={sampleMatch} onReveal={jest.fn()} />,
    );

    // Always 6 regular + 1 strong = 7, since reveal shows best 6-number combination
    expect(getAllByText('?').length).toBe(7);
  });
});

test('the whole card is one labelled button, not just a hint', async () => {
  const { getByLabelText } = await render(
    <PreRevealCard set={sampleSet} match={sampleMatch} onReveal={jest.fn()} />,
  );

  const card = getByLabelText(/Reveal results/);
  expect(card.props.accessibilityRole).toBe('button');
});

test('the label does not announce the result before the reveal', async () => {
  // A screen reader reads the label as soon as the card is focused, so a count
  // in it spoils the set the card exists to hide (#92 review).
  const { getByTestId } = await render(
    <PreRevealCard set={sampleSet} match={sampleMatch} onReveal={jest.fn()} />,
  );

  const card = getByTestId('pre-reveal-card');
  expect(card.props.accessibilityLabel).toBe('Reveal results');
  expect(String(card.props.accessibilityLabel)).not.toMatch(/\d/);
});
