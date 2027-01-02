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

jest.mock('@/features/reveal', () => ({
  PreRevealCard: jest.requireActual('@/features/reveal/components/preRevealCard').PreRevealCard,
  PostRevealCard: jest.requireActual('@/features/reveal/components/postRevealCard').PostRevealCard,
}));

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
  it('renders all numbers and strong number', async () => {
    const { getByText } = await render(<SetCard set={mockSet} />);
    for (const n of mockSet.numbers) {
      expect(getByText(String(n))).toBeTruthy();
    }
    expect(getByText(String(mockSet.strongNumber))).toBeTruthy();
  });

  it('shows Manual source badge for manual sets', async () => {
    const { getByText } = await render(<SetCard set={mockSet} />);
    expect(getByText('Manual')).toBeTruthy();
  });

  it('shows Quick Pick source badge for quick_pick sets', async () => {
    const { getByText } = await render(
      <SetCard set={{ ...mockSet, source: 'quick_pick' }} />,
    );
    expect(getByText('Quick Pick')).toBeTruthy();
  });

  it('renders formatted date', async () => {
    const { getByText } = await render(<SetCard set={mockSet} />);
    expect(getByText('Apr 6, 2026')).toBeTruthy();
  });

  it('shows pin indicator when isPinned', async () => {
    const { getByTestId } = await render(
      <SetCard set={{ ...mockSet, isPinned: true }} />,
    );
    expect(getByTestId('pin-icon')).toBeTruthy();
  });

  it('does not show pin indicator when not pinned', async () => {
    const { queryByTestId } = await render(<SetCard set={mockSet} />);
    expect(queryByTestId('pin-icon')).toBeNull();
  });

  it('calls onTogglePin when Pin is selected from context menu', async () => {
    const onTogglePin = jest.fn();
    const { getByA11yHint, getByText } = await render(
      <SetCard set={mockSet} onTogglePin={onTogglePin} onDelete={jest.fn()} />,
    );
    await fireEvent(getByA11yHint('Long press for options'), 'longPress');
    await fireEvent.press(getByText('Pin to top'));
    expect(onTogglePin).toHaveBeenCalledWith('test-id');
  });

  it('calls onDelete when Delete is selected from context menu', async () => {
    const onDelete = jest.fn();
    const { getByA11yHint, getByText } = await render(
      <SetCard set={mockSet} onTogglePin={jest.fn()} onDelete={onDelete} />,
    );
    await fireEvent(getByA11yHint('Long press for options'), 'longPress');
    await fireEvent.press(getByText('Delete'));
    expect(onDelete).toHaveBeenCalledWith('test-id');
  });

  it('shows Unpin text for pinned sets in context menu', async () => {
    const { getByA11yHint, getByText } = await render(
      <SetCard set={{ ...mockSet, isPinned: true }} onTogglePin={jest.fn()} onDelete={jest.fn()} />,
    );
    await fireEvent(getByA11yHint('Long press for options'), 'longPress');
    expect(getByText('Unpin')).toBeTruthy();
  });
});

describe('SetCard expert filter details', () => {
  const config = {
    frequencyBias: null,
    overduePriority: null,
    pairSynergy: true,
    oddEvenRatio: '3:3' as const,
    highLowBalance: null,
    sumRange: { enabled: true, min: 100, max: 130 },
    primeBias: false,
    whitelist: [],
    blacklist: [],
    maxConsecutive: null,
    avoidPastWinners: false,
  };
  const guruSet: LottoSet = { ...mockSet, source: 'smart_pick', filterConfig: config };

  it('shows the applied filters when the Expert Pick badge is pressed and hides them on a second press', async () => {
    const { getByText, getByTestId, queryByTestId } = await render(<SetCard set={guruSet} />);
    expect(getByText('Expert Pick · 3')).toBeTruthy();
    expect(queryByTestId('set-card-filters')).toBeNull();

    await fireEvent.press(getByTestId('set-card-filter-badge'));
    expect(getByTestId('set-card-filters')).toBeTruthy();
    expect(getByText('Common Pairs')).toBeTruthy();
    expect(getByText(/Odd \/ Even Ratio/)).toBeTruthy();
    expect(getByText(/Sum Range/)).toBeTruthy();

    await fireEvent.press(getByTestId('set-card-filter-badge'));
    expect(queryByTestId('set-card-filters')).toBeNull();
  });

  it('does not make the badge tappable for Expert Pick sets without filters', async () => {
    const { queryByTestId, getByText } = await render(
      <SetCard
        set={{
          ...guruSet,
          filterConfig: { ...config, pairSynergy: false, oddEvenRatio: null, sumRange: null },
        }}
      />,
    );
    expect(getByText('Expert Pick')).toBeTruthy();
    expect(queryByTestId('set-card-filter-badge')).toBeNull();
  });

  it('does not make the badge tappable for manual or quick pick sets', async () => {
    expect((await render(<SetCard set={mockSet} />)).queryByTestId('set-card-filter-badge')).toBeNull();
    expect(
      (await render(<SetCard set={{ ...mockSet, source: 'quick_pick' }} />)).queryByTestId('set-card-filter-badge'),
    ).toBeNull();
  });

  it('still opens the pin/delete menu on long press of an Expert Pick set', async () => {
    const onDelete = jest.fn();
    const { getByA11yHint, getByText } = await render(
      <SetCard set={guruSet} onTogglePin={jest.fn()} onDelete={onDelete} />,
    );
    await fireEvent(getByA11yHint('Long press for options'), 'longPress');
    await fireEvent.press(getByText('Delete'));
    expect(onDelete).toHaveBeenCalledWith('test-id');
  });

  it('opens the pin/delete menu on long press of the badge itself', async () => {
    const onTogglePin = jest.fn();
    const { getByTestId, getByText } = await render(
      <SetCard set={guruSet} onTogglePin={onTogglePin} onDelete={jest.fn()} />,
    );
    await fireEvent(getByTestId('set-card-filter-badge'), 'longPress');
    await fireEvent.press(getByText('Pin to top'));
    expect(onTogglePin).toHaveBeenCalledWith('test-id');
  });

  it('tapping the badge does not open the menu', async () => {
    const { getByTestId, queryByText } = await render(
      <SetCard set={guruSet} onTogglePin={jest.fn()} onDelete={jest.fn()} />,
    );
    await fireEvent.press(getByTestId('set-card-filter-badge'));
    expect(queryByText('Pin to top')).toBeNull();
  });

  it('pre-reveal and post-reveal cards show only the source label, without a filter counter', async () => {
    const match = {
      id: 'm1',
      setId: 'test-id',
      drawNumber: 3800,
      matchedNumbers: [3],
      bestMatchCount: 1,
      strongMatched: false,
      revealed: false,
    } as any;
    const pre = await render(<SetCard set={guruSet} latestMatch={match} onReveal={jest.fn()} />);
    expect(pre.getByTestId('pre-reveal-card')).toBeTruthy();
    expect(pre.queryByTestId('set-card-filter-badge')).toBeNull();
    expect(pre.queryByText('Expert Pick · 3')).toBeNull();

    const post = await render(<SetCard set={guruSet} latestMatch={{ ...match, revealed: true }} />);
    expect(post.getByTestId('post-reveal-card')).toBeTruthy();
    expect(post.queryByTestId('set-card-filter-badge')).toBeNull();
    expect(post.queryByText('Expert Pick · 3')).toBeNull();
  });
});
