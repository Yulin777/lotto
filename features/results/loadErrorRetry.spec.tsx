import React from 'react';
import { LoadErrorRetry } from '@/components/loadErrorRetry';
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
let mockJackpot: Record<string, unknown> = {};
const mockRefetchJackpot = jest.fn().mockResolvedValue({});
jest.mock('./useJackpot', () => ({ useJackpot: () => mockJackpot }));
// The prize table has its own tests; here it must not reach the network (#166).
jest.mock('./useDrawPrizes', () => ({
  useDrawPrizes: () => ({ views: [], isLoading: false, isError: false, hasDrawPrizes: false }),
}));
let mockHistory: Record<string, unknown> = { points: [], hasMatches: false, isLoading: false };
const mockRefetchHistory = jest.fn().mockResolvedValue({});
jest.mock('@/features/analytics/useAnalytics', () => ({ useRangeAnalytics: () => mockAnalytics }));
jest.mock('@/features/analytics/useMatchHistory', () => ({ useMatchHistory: () => mockHistory }));
let mockIsPro = true;
jest.mock('@/lib/entitlements', () => ({ useEntitlements: () => ({ isPro: mockIsPro, allowedTimeRanges: [] }) }));
jest.mock('@/components/proGate', () => {
  const { View } = require('react-native');
  return {
    ProGate: ({ children, locked }: { children: React.ReactNode; locked: boolean }) => (
      <View testID={locked ? 'pro-gate-locked' : 'pro-gate-open'}>{children}</View>
    ),
  };
});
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
  mockIsPro = true;
  mockJackpot = { jackpot: null, drawNumber: null, displayDate: null, isLoading: false, isError: false, refetch: mockRefetchJackpot };
  mockHistory = { points: [], hasMatches: false, isLoading: false, isError: false, refetch: mockRefetchHistory };
});


describe('Results screen load error (#41)', () => {
  it('shows an error with Try again instead of "No draw results yet" when loading failed', () => {
    mockDraws = { latestDraw: null, pastDraws: [], isLoading: false, isError: true, refetch: mockRefetchDraws };
    const { getByTestId, getByText, queryByText } = render(<ResultsScreen />, { wrapper });
    expect(getByTestId('load-error-retry')).toBeTruthy();
    expect(queryByText('No draw results yet')).toBeNull();
    fireEvent.press(getByText('Try again'));
    expect(mockRefetchDraws).toHaveBeenCalled();
    expect(mockRefetchJackpot).toHaveBeenCalled();
  });

  it('keeps showing cached draws when a refresh fails', () => {
    mockDraws = { latestDraw: draw, pastDraws: [], isLoading: false, isError: false, refetch: mockRefetchDraws };
    const { queryByTestId, queryAllByText } = render(<ResultsScreen />, { wrapper });
    expect(queryByTestId('load-error-retry')).toBeNull();
    expect(queryAllByText(/3907/).length).toBeGreaterThan(0);
  });

  it('shows a jackpot error with retry when the jackpot failed and draws loaded', () => {
    mockDraws = { latestDraw: draw, pastDraws: [], isLoading: false, isError: false, refetch: mockRefetchDraws };
    mockJackpot = { ...mockJackpot, isError: true };
    const { getByText } = render(<ResultsScreen />, { wrapper });
    expect(getByText("Couldn't load the jackpot.")).toBeTruthy();
    fireEvent.press(getByText('Try again'));
    expect(mockRefetchJackpot).toHaveBeenCalled();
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

describe('Analytics error placement and match history (#41)', () => {
  it('keeps the retry reachable outside the locked Pro gate', () => {
    mockIsPro = false;
    mockDraws = { latestDraw: null, pastDraws: [], isLoading: false, isError: true, refetch: mockRefetchDraws };
    mockAnalytics = { data: emptyStats, isLoading: false, isError: true, refetch: mockRefetchAnalytics };
    const { getByTestId, queryByTestId } = render(<AnalyticsScreen />, { wrapper });
    // Default range is not a Pro range, so the error shows and is not locked.
    expect(getByTestId('load-error-retry')).toBeTruthy();
    expect(queryByTestId('pro-gate-locked')).toBeNull();
  });

  it('shows an error with retry when the match history failed to load', () => {
    mockDraws = { latestDraw: draw, pastDraws: [], isLoading: false, isError: false, refetch: mockRefetchDraws };
    mockAnalytics = { data: { ...emptyStats, frequency: { frequencies: {}, totalDraws: 50 } }, isLoading: false, isError: false, refetch: mockRefetchAnalytics };
    mockHistory = { ...mockHistory, isError: true };
    const { getByTestId, getByText } = render(<AnalyticsScreen />, { wrapper });
    expect(getByTestId('load-error-retry')).toBeTruthy();
    fireEvent.press(getByText('Try again'));
    expect(mockRefetchHistory).toHaveBeenCalled();
  });
});

describe('LoadErrorRetry button state', () => {
  it('disables the button and marks it busy while retrying', () => {
    const onRetry = jest.fn();
    const { getByRole, queryByText } = render(<LoadErrorRetry onRetry={onRetry} retrying />);
    const button = getByRole('button');
    expect(button.props.accessibilityState).toMatchObject({ disabled: true, busy: true });
    expect(queryByText('Try again')).toBeNull();
    fireEvent.press(button);
    expect(onRetry).not.toHaveBeenCalled();
  });

  it('uses neutral copy that does not blame the connection', () => {
    const { getByText } = render(<LoadErrorRetry onRetry={jest.fn()} />);
    expect(getByText("Couldn't load the data. Try again.")).toBeTruthy();
  });
});
