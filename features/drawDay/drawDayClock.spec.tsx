import React from 'react';
import { render, renderHook, act } from '@testing-library/react-native';
import { computeDrawDayState, useDrawDayState } from './useDrawDayState';
import { PrizeCard } from './components/prizeCard';
import { setServerTimeOffset } from '@/lib/drawSchedule';

// This spec drives its own clock with setSystemTime, so it overrides the
// suite-wide fixed-Wednesday useNow default (jest.setupAfterEnv.js, #299) with a
// system-time-driven one; PrizeCard reads the clock through useNow.
jest.mock('@/lib/useNow', () => ({ useNow: () => new Date() }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native');
  return { LinearGradient: (props: any) => <View {...props} /> };
});

let mockJackpot = {
  jackpot: 5_000_000 as number | null,
  doubleJackpot: 10_000_000 as number | null,
  drawNumber: 4000 as number | null,
  displayDate: null as string | null,
  isLoading: false,
  refetch: jest.fn(),
};
let mockLatest: { drawNumber: number; date: string } | null = { drawNumber: 3999, date: '2026-12-29' };
jest.mock('@/features/results/useJackpot', () => ({ useJackpot: () => mockJackpot }));
jest.mock('@/features/results/useDraws', () => ({ useDraws: () => ({ latestDraw: mockLatest }) }));

// Israel wall-clock -> UTC instant, with the UTC offset Israel uses on that date.
const il = (iso: string, offsetHours: 2 | 3) =>
  new Date(new Date(iso + 'Z').getTime() - offsetHours * 3600_000);

beforeEach(() => {
  setServerTimeOffset(0);
  jest.useFakeTimers();
  mockJackpot = { ...mockJackpot, jackpot: 5_000_000, doubleJackpot: 10_000_000, drawNumber: 4000 };
  mockLatest = { drawNumber: 3999, date: '2026-12-29' };
});
afterEach(() => {
  jest.useRealTimers();
});

describe('computeDrawDayState with a mocked clock', () => {
  const cases: Array<[string, Date, string | null, string, string]> = [
    // label, now, latest draw date, phase, text
    ['Tue before close', il('2026-12-29T10:00:00', 2), '2026-12-26', 'countdown', 'Draw in 12h 45m'],
    ['Tue 22:44, just before 22:45', il('2026-12-29T22:44:00', 2), '2026-12-26', 'countdown', 'Draw in 1m'],
    ['Tue 22:45, sales close, results not in', il('2026-12-29T22:45:00', 2), '2026-12-26', 'resultsWindow', 'Draw happening now...'],
    ['Tue 23:30, results in', il('2026-12-29T23:30:00', 2), '2026-12-29', 'resultsReady', 'Results are in — reveal your sets'],
    ['Wed 00:30, after midnight, results missing', il('2026-12-30T00:30:00', 2), '2026-12-26', 'resultsWindow', 'Draw happening now...'],
    ['Wed 00:30, after midnight, results in', il('2026-12-30T00:30:00', 2), '2026-12-29', 'resultsReady', 'Results are in — reveal your sets'],
    ['Wed 07:59, results in', il('2026-12-30T07:59:00', 2), '2026-12-29', 'resultsReady', 'Results are in — reveal your sets'],
    ['Wed 08:00, window over', il('2026-12-30T08:00:00', 2), '2026-12-29', 'inactive', 'Draw in 86h 45m'],
    ['Sat before close', il('2026-12-26T12:00:00', 2), '2026-12-22', 'countdown', 'Draw in 10h 45m'],
    ['Sat 22:44', il('2026-12-26T22:44:00', 2), '2026-12-22', 'countdown', 'Draw in 1m'],
    ['Sat 22:46, results missing', il('2026-12-26T22:46:00', 2), '2026-12-22', 'resultsWindow', 'Draw happening now...'],
    ['Sun 01:00 after Sat draw, results in', il('2026-12-27T01:00:00', 2), '2026-12-26', 'resultsReady', 'Results are in — reveal your sets'],
    ['Sun daytime', il('2026-12-27T12:00:00', 2), '2026-12-26', 'inactive', 'Draw in 58h 45m'],
    ['Mon daytime', il('2026-12-28T12:00:00', 2), '2026-12-26', 'inactive', 'Draw in 34h 45m'],
    ['Thu daytime', il('2026-12-31T12:00:00', 2), '2026-12-29', 'inactive', 'Draw in 58h 45m'],
    ['Fri daytime', il('2027-01-01T12:00:00', 2), '2026-12-29', 'inactive', 'Draw in 34h 45m'],
    // DST ends Sun 25 Oct 2026 (UTC+3 -> UTC+2). Saturday 24 Oct is still UTC+3.
    ['Sat 24 Oct 2026 (summer time) 21:45', il('2026-10-24T21:45:00', 3), '2026-10-20', 'countdown', 'Draw in 1h 0m'],
    ['Sat 24 Oct 2026 22:45 (summer time)', il('2026-10-24T22:45:00', 3), '2026-10-20', 'resultsWindow', 'Draw happening now...'],
    ['Sun 25 Oct 2026 07:30 after DST end', il('2026-10-25T07:30:00', 2), '2026-10-24', 'resultsReady', 'Results are in — reveal your sets'],
    ['Tue 27 Oct 2026 22:44 (winter time)', il('2026-10-27T22:44:00', 2), '2026-10-24', 'countdown', 'Draw in 1m'],
    // DST starts Fri 27 Mar 2026 (UTC+2 -> UTC+3).
    ['Sat 28 Mar 2026 (summer time) 22:44', il('2026-03-28T22:44:00', 3), '2026-03-24', 'countdown', 'Draw in 1m'],
    ['Sat 28 Mar 2026 22:45 (summer time)', il('2026-03-28T22:45:00', 3), '2026-03-24', 'resultsWindow', 'Draw happening now...'],
    ['Tue 24 Mar 2026 22:45 (winter time)', il('2026-03-24T22:45:00', 2), '2026-03-21', 'resultsWindow', 'Draw happening now...'],
  ];

  it.each(cases)('%s', (_label, now, latest, phase, text) => {
    jest.setSystemTime(now);
    const state = computeDrawDayState(new Date(), true, latest);
    expect(state.phase).toBe(phase);
    expect(state.bannerText).toBe(text);
  });

  it('never counts down to a draw that already closed', () => {
    // Walk every hour of two weeks and make sure a countdown is always positive and in the future.
    const start = il('2026-10-20T00:00:00', 3).getTime();
    for (let h = 0; h < 24 * 21; h++) {
      const now = new Date(start + h * 3600_000);
      const state = computeDrawDayState(now, false, null);
            if (state.phase !== 'countdown' && state.phase !== 'inactive') continue;
      const m = /^Draw in (?:(\d+)h )?(\d+)m$/.exec(state.bannerText);
      expect(m).not.toBeNull();
      const minutes = (m![1] ? parseInt(m![1], 10) * 60 : 0) + parseInt(m![2], 10);
      if (state.phase === 'countdown' || state.phase === 'inactive') expect(minutes).toBeGreaterThan(0);
    }
  });
});

describe('useDrawDayState hook', () => {
  it('recomputes every minute as the clock passes 22:45', async () => {
    jest.setSystemTime(il('2026-12-29T22:44:30', 2));
    const { result } = await renderHook(() => useDrawDayState(false, '2026-12-26'));
    expect(result.current.phase).toBe('countdown');
    await act(() => {
      jest.advanceTimersByTime(60_000);
    });
    expect(result.current.phase).toBe('resultsWindow');
    expect(result.current.bannerText).toBe('Draw happening now...');
  });

  it('uses the current clock on Saturday too', async () => {
    jest.setSystemTime(il('2026-12-26T09:45:00', 2));
    const { result } = await renderHook(() => useDrawDayState(false, '2026-12-22'));
    expect(result.current).toEqual({ phase: 'countdown', bannerText: 'Draw in 13h 0m' });
  });
});

describe('PrizeCard on draw days', () => {
  const label = async () => await render(<PrizeCard />);

  it('shows the upcoming draw on Tuesday before close', async () => {
    jest.setSystemTime(il('2026-12-29T18:00:00', 2));
    mockLatest = { drawNumber: 3998, date: '2026-12-26' };
    mockJackpot = { ...mockJackpot, drawNumber: 3999 };
    expect((await label()).getByTestId('prize-card-label').props.children).toBe('First prize · Draw 3999');
  });

  it('shows the upcoming draw on Saturday before close', async () => {
    jest.setSystemTime(il('2027-01-02T18:00:00', 2));
    mockLatest = { drawNumber: 3999, date: '2026-12-29' };
    mockJackpot = { ...mockJackpot, drawNumber: 4000 };
    expect((await label()).getByTestId('prize-card-label').props.children).toBe('First prize · Draw 4000');
  });

  it('is hidden on non-draw days', async () => {
    jest.setSystemTime(il('2026-12-30T12:00:00', 2));
    expect((await label()).queryByTestId('prize-card')).toBeNull();
  });

  it('hides a stale jackpot whose draw already has results', async () => {
    jest.setSystemTime(il('2026-12-29T23:30:00', 2));
    mockLatest = { drawNumber: 3999, date: '2026-12-29' };
    mockJackpot = { ...mockJackpot, drawNumber: 3999 };
    expect((await label()).queryByTestId('prize-card')).toBeNull();
  });

        it('still shows the draw in progress while its results are pending (Tue 23:30)', async () => {
    jest.setSystemTime(il('2026-12-29T23:30:00', 2));
    mockLatest = { drawNumber: 3998, date: '2026-12-26' };
    mockJackpot = { ...mockJackpot, drawNumber: 3999 };
    expect((await label()).getByTestId('prize-card-label').props.children).toBe('First prize · Draw 3999');
  });

  it('never shows a next_draw from an earlier draw day (Saturday, next_draw is Tuesday 3999, latest 3998)', async () => {
    jest.setSystemTime(il('2027-01-02T12:00:00', 2));
    mockLatest = { drawNumber: 3998, date: '2026-12-26' };
    mockJackpot = { ...mockJackpot, drawNumber: 3999 };
    expect((await label()).queryByTestId('prize-card')).toBeNull();
  });

  it('after midnight, the draw still waiting for results stays shown', async () => {
          jest.setSystemTime(il('2026-12-30T00:30:00', 2));
    mockLatest = { drawNumber: 3998, date: '2026-12-26' };
    mockJackpot = { ...mockJackpot, drawNumber: 3999 };
    expect((await label()).getByTestId('prize-card-label').props.children).toBe('First prize · Draw 3999');
  });
});
