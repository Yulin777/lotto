import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { AnalyticsScreen } from './analyticsScreen';

jest.mock('@/features/results/useDraws', () => ({
  useDraws: jest.fn(),
}));
jest.mock('./useAnalytics', () => ({
  useFrequencyData: jest.fn(),
}));
jest.mock('./useOverdueData', () => ({
  useOverdueData: jest.fn(),
}));
jest.mock('./useMatchHistory', () => ({
  useMatchHistory: jest.fn(),
}));
jest.mock('@/components/proGate', () => ({
  ProGate: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/lib/entitlements', () => ({
  useEntitlements: () => ({
    isPro: false,
    canSaveSet: true,
    canSmartPick: true,
    smartPicksRemaining: 3,
    smartPicksUsed: 0,
    setCount: 0,
    setLimit: 10,
    allowedTimeRanges: ['last_6_months', 'last_30_days'],
    gateReason: null,
  }),
}));

const mockUseDraws = require('@/features/results/useDraws').useDraws as jest.Mock;
const mockUseFrequencyData = require('./useAnalytics').useFrequencyData as jest.Mock;
const mockUseOverdueData = require('./useOverdueData').useOverdueData as jest.Mock;
const mockUseMatchHistory = require('./useMatchHistory').useMatchHistory as jest.Mock;

const mockFreqData = {
  frequencies: Object.fromEntries(
    Array.from({ length: 37 }, (_, i) => [i + 1, (i + 1) * 3]),
  ),
  totalDraws: 100,
};

beforeEach(() => {
  mockUseDraws.mockReturnValue({
    latestDraw: null,
    pastDraws: [],
    isLoading: false,
    refetch: jest.fn(),
  });
  mockUseFrequencyData.mockReturnValue({
    data: mockFreqData,
    isLoading: false,
  });
  mockUseOverdueData.mockReturnValue({
    entries: [
      { number: 13, drawsSince: 45, daysSince: 120, lastDate: '2025-12-01' },
      { number: 7, drawsSince: 38, daysSince: 100, lastDate: '2025-12-20' },
      { number: 31, drawsSince: 30, daysSince: 80, lastDate: '2026-01-15' },
      { number: 2, drawsSince: 25, daysSince: 65, lastDate: '2026-01-30' },
    ],
    isLoading: false,
  });
  mockUseMatchHistory.mockReturnValue({
    points: [],
    hasMatches: false,
    isLoading: false,
  });
});

test('renders 37 heatmap cells', () => {
  render(<AnalyticsScreen />);
  for (let i = 1; i <= 37; i++) {
    expect(
      screen.getByLabelText(
        `Number ${i}, appeared ${mockFreqData.frequencies[i]} times`,
      ),
    ).toBeTruthy();
  }
});

test('shows skeleton during loading', () => {
  mockUseDraws.mockReturnValue({
    latestDraw: null,
    pastDraws: [],
    isLoading: true,
    refetch: jest.fn(),
  });
  mockUseFrequencyData.mockReturnValue({
    data: mockFreqData,
    isLoading: true,
  });
  render(<AnalyticsScreen />);
  // Skeleton doesn't render number accessibility labels
  expect(screen.queryByLabelText(/^Number 1, appeared/)).toBeNull();
});

test('renders 4 time range options', () => {
  render(<AnalyticsScreen />);
  expect(screen.getByText('All Time')).toBeTruthy();
  expect(screen.getByText('Last Year')).toBeTruthy();
  expect(screen.getByText('Last 6 Months')).toBeTruthy();
  expect(screen.getByText('Last 30 Days')).toBeTruthy();
});

test('displays draw count', () => {
  render(<AnalyticsScreen />);
  expect(screen.getByText('Based on 100 draws')).toBeTruthy();
});

test('time range change updates useFrequencyData call', () => {
  render(<AnalyticsScreen />);
  // Initially called with 'last_30_days' (free-tier default)
  expect(mockUseFrequencyData).toHaveBeenCalledWith([], 'last_30_days');

  // Press a different time range
  fireEvent.press(screen.getByText('Last 6 Months'));

  // Should be called with the new time range
  expect(mockUseFrequencyData).toHaveBeenCalledWith([], 'last_6_months');
});

test('renders overdue widget with top 4 numbers', () => {
  render(<AnalyticsScreen />);
  expect(
    screen.getByLabelText('Number 13, last drawn 120 days ago'),
  ).toBeTruthy();
  expect(
    screen.getByLabelText('Number 7, last drawn 100 days ago'),
  ).toBeTruthy();
  expect(
    screen.getByLabelText('Number 31, last drawn 80 days ago'),
  ).toBeTruthy();
  expect(
    screen.getByLabelText('Number 2, last drawn 65 days ago'),
  ).toBeTruthy();
});

test('heatmap cell is pressable', () => {
  render(<AnalyticsScreen />);
  const cell = screen.getByLabelText(
    `Number 1, appeared ${mockFreqData.frequencies[1]} times`,
  );
  fireEvent.press(cell);
  // Verify no crash — press is handled gracefully
  expect(cell).toBeTruthy();
});

test('renders odd/even and sum charts', () => {
  mockUseDraws.mockReturnValue({
    latestDraw: { drawNumber: 100, date: '2026-01-01', numbers: [1, 2, 3, 4, 5, 6], strongNumber: 1 },
    pastDraws: [],
    isLoading: false,
    refetch: jest.fn(),
  });
  render(<AnalyticsScreen />);
  expect(screen.getByText('Odd / Even Distribution')).toBeTruthy();
  expect(screen.getByText('Sum Distribution')).toBeTruthy();
});

test('match history hidden when no matches', () => {
  render(<AnalyticsScreen />);
  expect(screen.queryByText('Your Match History')).toBeNull();
});

test('match history shown when has matches', () => {
  mockUseMatchHistory.mockReturnValue({
    points: [
      { drawNumber: 100, matchCount: 3, date: '2026-01-01' },
      { drawNumber: 101, matchCount: 2, date: '2026-01-04' },
    ],
    hasMatches: true,
    isLoading: false,
  });
  render(<AnalyticsScreen />);
  expect(screen.getByText('Your Match History')).toBeTruthy();
});

test('pro gate wraps heatmap for pro time ranges', () => {
  // This test just verifies the component renders without errors
  // when a pro time range is selected (actual gating tested via ProGate unit tests)
  render(<AnalyticsScreen />);
  fireEvent.press(screen.getByText('All Time'));
  // Heatmap should still render (mock passes through)
  expect(screen.getByLabelText(`Number 1, appeared ${mockFreqData.frequencies[1]} times`)).toBeTruthy();
});

test('overdue widget hidden during loading', () => {
  mockUseOverdueData.mockReturnValue({
    entries: [],
    isLoading: true,
  });
  render(<AnalyticsScreen />);
  expect(screen.queryByText('Sleeping Numbers')).toBeNull();
});
