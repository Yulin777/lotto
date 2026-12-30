import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// #41: a failed draws/analytics fetch used to look like "no results" or an empty
// screen. It now shows an error message with a Try again button.

const mockRefetchDraws = jest.fn().mockResolvedValue({});
const mockRefetchAnalytics = jest.fn().mockResolvedValue({});

let mockDraws: Record<string, unknown> = {};
let mockAnalytics: Record<string, unknown> = {};

jest.mock('./useDraws', () => ({ useDraws: () => mockDraws }));
jest.mock('@/features/results/useDraws', () => ({ useDraws: () => mockDraws }));
jest.mock('./useJackpot', () => ({
  useJackpot: () => ({
    jackpot: null,
    drawNumber: null,
    displayDate: null,
    isLoading: false,
    refetch: jest.fn().mockResolvedValue({}),
  }),
}));
jest.mock('@/features/analytics/useAnalytics', () => ({ useRangeAnalytics: () => mockAnalytics }));
jest.mock('@/features/analytics/useMatchHistory', () => ({
  useMatchHistory: () => ({ points: [], hasMatches: false, isLoading: false }),
}));
jest.mock('@/lib/entitlements', () => ({ useEntitlements: () => ({ isPro: true, allowedTimeRanges: [] }) }));
jest.mock('@/components/proGate', () => ({ ProGate: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('@shopify/flash-list', () => {
  const { FlatList } = require('react-native');
  return { FlashList: FlatList };
});

import { ResultsScreen } from './resultsScreen';
import { AnalyticsScreen } from '@/features/analytics/analyticsScreen';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

const draw = {
  drawNumber: 3907,
  date: '2026-03-17',
  time: '23:10',
  numbers: [3, 7, 15, 22, 29, 34],
  strongNumber: 5,
  totalPrizes: 0,
};

const emptyStats = {
  frequency: { frequencies: {}, totalDraws: 0 },
  overdue: [],
  oddEven: { oddPercent: 0, evenPercent: 0, totalDraws: 0 },
  sumDistribution: [],
  commonPairs: [],
  numberDetails: {},
  computedAt: null,
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('Results screen load error (#41)', () => {
  it('shows an error with Try again instead of "No draw results yet" when loading failed', () => {
    mockDraws = { latestDraw: null, pastDraws: [], isLoading: false, isError: true, refetch: mockRefetchDraws };
    const { getByTestId, getByText, queryByText } = render(<ResultsScreen />, { wrapper });
    expect(getByTestId('load-error-retry')).toBeTruthy();
    expect(queryByText('No draw results yet')).toBeNull();
    fireEvent.press(getByText('Try again'));
    expect(mockRefetchDraws).toHaveBeenCalled();
  });

  it('keeps showing cached draws when a refresh fails', () => {
    mockDraws = { latestDraw: draw, pastDraws: [], isLoading: false, isError: false, refetch: mockRefetchDraws };
    const { queryByTestId } = render(<ResultsScreen />, { wrapper });
    expect(queryByTestId('load-error-retry')).toBeNull();
  });

  it('shows "No draw results yet" when loading succeeded with no draws', () => {
    mockDraws = { latestDraw: null, pastDraws: [], isLoading: false, isError: false, refetch: mockRefetchDraws };
    const { getByText, queryByTestId } = render(<ResultsScreen />, { wrapper });
    expect(getByText('No draw results yet')).toBeTruthy();
    expect(queryByTestId('load-error-retry')).toBeNull();
  });
});

describe('Analytics screen load error (#41)', () => {
  it('shows an error with Try again when stats and draws both failed to load', async () => {
    mockDraws = { latestDraw: null, pastDraws: [], isLoading: false, isError: true, refetch: mockRefetchDraws };
    mockAnalytics = { data: emptyStats, isLoading: false, isError: true, refetch: mockRefetchAnalytics };
    const { getByTestId, getByText, queryByText } = render(<AnalyticsScreen />, { wrapper });
    expect(getByTestId('load-error-retry')).toBeTruthy();
    expect(queryByText(/Based on/)).toBeNull();
    fireEvent.press(getByText('Try again'));
    await waitFor(() => expect(mockRefetchAnalytics).toHaveBeenCalled());
    expect(mockRefetchDraws).toHaveBeenCalled();
  });

  it('does not show the error when stats loaded', () => {
    mockDraws = { latestDraw: draw, pastDraws: [], isLoading: false, isError: false, refetch: mockRefetchDraws };
    mockAnalytics = {
      data: { ...emptyStats, frequency: { frequencies: {}, totalDraws: 50 } },
      isLoading: false,
      isError: false,
      refetch: mockRefetchAnalytics,
    };
    const { queryByTestId } = render(<AnalyticsScreen />, { wrapper });
    expect(queryByTestId('load-error-retry')).toBeNull();
  });
});
