import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { AnalyticsScreen } from './analyticsScreen';
import { getHeatmapColor } from './components/heatmapCell';
import { computePercentiles } from '@/lib/analyticsCompute';

jest.mock('@/features/results/useDraws', () => ({
  useDraws: jest.fn(),
}));
jest.mock('./useAnalytics', () => ({
  useRangeAnalytics: jest.fn(),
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
const mockUseRangeAnalytics = require('./useAnalytics').useRangeAnalytics as jest.Mock;
const mockUseMatchHistory = require('./useMatchHistory').useMatchHistory as jest.Mock;

const mockFreqData = {
  frequencies: Object.fromEntries(
    Array.from({ length: 37 }, (_, i) => [i + 1, (i + 1) * 3]),
  ),
  totalDraws: 100,
};

const mockRangeData = {
  frequency: mockFreqData,
  overdue: [
    { number: 13, drawsSince: 45, daysSince: 120, lastDate: '2025-12-01' },
    { number: 7, drawsSince: 38, daysSince: 100, lastDate: '2025-12-20' },
    { number: 31, drawsSince: 30, daysSince: 80, lastDate: '2026-01-15' },
    { number: 2, drawsSince: 25, daysSince: 65, lastDate: '2026-01-30' },
  ],
  oddEven: { oddPercent: 52.3, evenPercent: 47.7, totalDraws: 100 },
  sumDistribution: [
    { key: 'under_80', min: 21, max: 79, count: 7 },
    { key: '80_99', min: 80, max: 99, count: 22 },
    { key: '100_119', min: 100, max: 119, count: 29 },
    { key: '120_139', min: 120, max: 139, count: 26 },
    { key: '140_159', min: 140, max: 159, count: 13 },
    { key: '160_plus', min: 160, max: 300, count: 3 },
  ],
  commonPairs: [
    { a: 1, b: 12, count: 14 },
    { a: 5, b: 22, count: 12 },
  ],
  numberDetails: {
    1: {
      frequency: 3,
      trend: 'down',
      lastAppearances: [
        { drawNumber: 3998, date: '2026-12-26' },
        { drawNumber: 3990, date: '2026-11-28' },
      ],
    },
    37: {
      frequency: 111,
      trend: 'up',
      lastAppearances: [{ drawNumber: 3998, date: '2026-12-26' }],
    },
  },
  computedAt: '2026-12-29T10:00:00.000Z',
};

beforeEach(() => {
  jest.clearAllMocks();
  mockUseDraws.mockReturnValue({
    latestDraw: null,
    pastDraws: [],
    isLoading: false,
    refetch: jest.fn(),
  });
  mockUseRangeAnalytics.mockReturnValue({
    data: mockRangeData,
    isLoading: false,
  });
  mockUseMatchHistory.mockReturnValue({
    points: [],
    hasMatches: false,
    isLoading: false,
  });
});

test('renders 37 heatmap cells', async () => {
  await render(<AnalyticsScreen />);
  for (let i = 1; i <= 37; i++) {
    expect(
      screen.getByLabelText(
        `Number ${i}, appeared ${mockFreqData.frequencies[i]} times`,
      ),
    ).toBeTruthy();
  }
});

test('shows skeleton during loading', async () => {
  mockUseDraws.mockReturnValue({
    latestDraw: null,
    pastDraws: [],
    isLoading: true,
    refetch: jest.fn(),
  });
  mockUseRangeAnalytics.mockReturnValue({
    data: mockRangeData,
    isLoading: true,
  });
  await render(<AnalyticsScreen />);
  expect(screen.queryByLabelText(/^Number 1, appeared/)).toBeNull();
});

test('renders 4 time range options', async () => {
  await render(<AnalyticsScreen />);
  expect(screen.getByText('All Time')).toBeTruthy();
  expect(screen.getByText('Last Year')).toBeTruthy();
  expect(screen.getByText('Last 6 Months')).toBeTruthy();
  expect(screen.getByText('Last 30 Days')).toBeTruthy();
});

test('displays draw count', async () => {
  await render(<AnalyticsScreen />);
  expect(screen.getByText('Based on 100 draws')).toBeTruthy();
});

test('defaults to last_6_months and updates useRangeAnalytics on range change', async () => {
  await render(<AnalyticsScreen />);
  expect(mockUseRangeAnalytics).toHaveBeenCalledWith([], 'last_6_months', { allowLocalFallback: expect.any(Boolean) });

  await fireEvent.press(screen.getByText('All Time'));
  expect(mockUseRangeAnalytics).toHaveBeenCalledWith([], 'all_time', { allowLocalFallback: expect.any(Boolean) });

  await fireEvent.press(screen.getByText('Last 30 Days'));
  expect(mockUseRangeAnalytics).toHaveBeenCalledWith([], 'last_30_days', { allowLocalFallback: expect.any(Boolean) });
});

test('renders overdue widget with top 4 numbers', async () => {
  await render(<AnalyticsScreen />);
  expect(screen.getByLabelText('Number 13, last drawn 120 days ago')).toBeTruthy();
  expect(screen.getByLabelText('Number 7, last drawn 100 days ago')).toBeTruthy();
  expect(screen.getByLabelText('Number 31, last drawn 80 days ago')).toBeTruthy();
  expect(screen.getByLabelText('Number 2, last drawn 65 days ago')).toBeTruthy();
});

test('pressing a cold number opens popup with matching heatmap color, trend, and range appearances', async () => {
  await render(<AnalyticsScreen />);
  const cell = screen.getByLabelText(
    `Number 1, appeared ${mockFreqData.frequencies[1]} times`,
  );
  await fireEvent.press(cell);

  // Popup ball color matches heatmap cell color for number 1 (coldest)
  const expectedPercentiles = computePercentiles(mockFreqData.frequencies);
  const expectedColor = getHeatmapColor(expectedPercentiles.get(1) ?? 0, 3, false);
  const ball = screen.getByTestId('number-detail-ball');
  expect(ball.props.style.backgroundColor).toBe(expectedColor.bg);

  // Trend, appearances, and total count from selected range
  expect(screen.getByText('Trending down')).toBeTruthy();
  expect(screen.getByText('Draw #3998')).toBeTruthy();
  expect(screen.getByText('26/12/2026')).toBeTruthy();
  expect(screen.getByText('Appeared 3 times total')).toBeTruthy();
});

test('renders odd/even, sum distribution, and common pairs from range analytics', async () => {
  await render(<AnalyticsScreen />);
  expect(screen.getByText('Odd vs Even')).toBeTruthy();
  expect(screen.getByText('52%')).toBeTruthy();
  expect(screen.getByText('Sum Dist.')).toBeTruthy();
  expect(screen.getByText('Common Pairs')).toBeTruthy();
  expect(screen.getByText('14x')).toBeTruthy();
});

test('match history hidden when no matches', async () => {
  await render(<AnalyticsScreen />);
  expect(screen.queryByText('Your Match History')).toBeNull();
});

test('match history shown when has matches', async () => {
  mockUseMatchHistory.mockReturnValue({
    points: [
      { drawNumber: 100, matchCount: 3, date: '2026-01-01' },
      { drawNumber: 101, matchCount: 2, date: '2026-01-04' },
    ],
    hasMatches: true,
    isLoading: false,
  });
  await render(<AnalyticsScreen />);
  expect(screen.getByText('Your Match History')).toBeTruthy();
});

test('pro gate wraps heatmap for pro time ranges', async () => {
  await render(<AnalyticsScreen />);
  await fireEvent.press(screen.getByText('All Time'));
  expect(
    screen.getByLabelText(`Number 1, appeared ${mockFreqData.frequencies[1]} times`),
  ).toBeTruthy();
});

test('overdue widget hidden during loading', async () => {
  mockUseRangeAnalytics.mockReturnValue({
    data: { ...mockRangeData, overdue: [] },
    isLoading: true,
  });
  await render(<AnalyticsScreen />);
  expect(screen.queryByText('Sleeping Numbers')).toBeNull();
});

test('sum distribution lists 20-wide buckets sorted by share with 1-decimal percentages', async () => {
  await render(<AnalyticsScreen />);
  for (const [label, pct] of [
    ['Under 80', '7.0%'],
    ['80–99', '22.0%'],
    ['100–119', '29.0%'],
    ['120–139', '26.0%'],
    ['140–159', '13.0%'],
    ['160+', '3.0%'],
  ]) {
    expect(screen.getByText(label)).toBeTruthy();
    expect(screen.getAllByText(pct).length).toBeGreaterThan(0);
  }
  const order = screen
    .getAllByTestId(/^sum-bucket-/)
    .map((n) => n.props.testID.replace('sum-bucket-', ''));
  expect(order).toEqual(['100_119', '120_139', '80_99', '140_159', 'under_80', '160_plus']);
});

test('shows when the precomputed stats were last computed', async () => {
  await render(<AnalyticsScreen />);
  expect(screen.getByTestId('analytics-cache-updated')).toHaveTextContent(/29\/12\/2026/);
});

test('hides the computed-at line when the screen is computing from local draws', async () => {
  mockUseRangeAnalytics.mockReturnValue({
    data: { ...mockRangeData, computedAt: null },
    isLoading: false,
  });

  await render(<AnalyticsScreen />);
  expect(screen.queryByTestId('analytics-cache-updated')).toBeNull();
});
