import React from 'react';
import { render } from '@testing-library/react-native';
import { PrizeCard, easeOutCubic } from './prizeCard';
import { useUIStore } from '@/features/ui/uiStore';
import { MAX_FONT_SCALE } from '@/lib/textScale';

let mockJackpot = {
  jackpot: 5_000_000 as number | null,
  doubleJackpot: 10_000_000 as number | null,
  drawNumber: 3999 as number | null,
  displayDate: null as string | null,
  isLoading: false,
  refetch: jest.fn(),
};
let mockLatest: { drawNumber: number; date: string } | null = { drawNumber: 3998, date: '2026-12-26' };

// This spec drives its own clock with setSystemTime below, so it overrides the
// suite-wide fixed-Wednesday useNow default (jest.setupAfterEnv.js, #299) with a
// system-time-driven one.
jest.mock('@/lib/useNow', () => ({ useNow: () => new Date() }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/results/useJackpot', () => ({ useJackpot: () => mockJackpot }));
jest.mock('@/features/results/useDraws', () => ({ useDraws: () => ({ latestDraw: mockLatest }) }));
jest.mock('../useDrawDayState', () => ({
  ...jest.requireActual('../useDrawDayState'),
  useDrawDayState: () => ({ phase: 'countdown', bannerText: 'Draw in 11h 20m' }),
}));
jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native');
  return { LinearGradient: (props: any) => <View {...props} /> };
});

describe('PrizeCard', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    // Tuesday 29 Dec 2026, 18:00 Israel time: a draw day before sales close.
    jest.setSystemTime(new Date('2026-12-29T16:00:00Z'));
    mockJackpot = { ...mockJackpot, jackpot: 5_000_000, doubleJackpot: 10_000_000, drawNumber: 3999 };
    mockLatest = { drawNumber: 3998, date: '2026-12-26' };
    useUIStore.setState({ language: 'en' });
  });

  it('shows the label, full prize, Double Lotto line and countdown in English', async () => {
    const { getByTestId } = await render(<PrizeCard />);
    expect(getByTestId('prize-card-label').props.children).toBe('First prize · Draw 3999');
    expect(getByTestId('prize-card-double').props.children).toBe('Double Lotto up to ₪10,000,000');
    expect(getByTestId('prize-card-countdown').props.children).toBe('Sales close in 11h 20m');
    expect(getByTestId('prize-card-perforation')).toBeTruthy();
  });

  it('shows Hebrew labels with ₪ after the amounts', async () => {
    useUIStore.setState({ language: 'he' });
    const { getByTestId, getByLabelText } = await render(<PrizeCard />);
    expect(getByTestId('prize-card-label').props.children).toBe('פרס ראשון · הגרלה 3999');
    expect(getByTestId('prize-card-double').props.children).toBe('דאבל לוטו עד 10,000,000 ₪');
    expect(getByTestId('prize-card-countdown').props.children).toBe('המכירה נסגרת בעוד 11 שע׳ 20 דק׳');
    expect(getByLabelText('5,000,000 ₪')).toBeTruthy();
  });

  it('omits the Double Lotto line when Pais did not publish it', async () => {
    mockJackpot = { ...mockJackpot, doubleJackpot: null };
    const { queryByTestId } = await render(<PrizeCard />);
    expect(queryByTestId('prize-card-double')).toBeNull();
  });

  it('is hidden when the jackpot is missing', async () => {
    mockJackpot = { ...mockJackpot, jackpot: null };
    const { queryByTestId } = await render(<PrizeCard />);
    expect(queryByTestId('prize-card')).toBeNull();
  });

  it('is hidden when the jackpot is stale (its draw already has results)', async () => {
    mockLatest = { drawNumber: 3999, date: '2026-12-29' };
    const { queryByTestId } = await render(<PrizeCard />);
    expect(queryByTestId('prize-card')).toBeNull();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('is hidden on a non-draw day', async () => {
    jest.setSystemTime(new Date('2026-12-30T10:00:00Z'));
    const { queryByTestId } = await render(<PrizeCard />);
    expect(queryByTestId('prize-card')).toBeNull();
  });

  it('caps the OS font scale on all four texts (#92 review)', async () => {
    const screen = await render(<PrizeCard />);
    // All four are capped, so all four are asserted unconditionally: a conditional
    // assertion would stay green if a render change dropped one of them (#171 review).
    for (const testID of [
      'prize-card-amount',
      'prize-card-label',
      'prize-card-double',
      'prize-card-countdown',
    ]) {
      expect(screen.getByTestId(testID).props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE);
    }
  });
});

describe('easeOutCubic', () => {
  it('starts at 0, ends at 1 and is ahead of linear in the middle', () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
  });
});
