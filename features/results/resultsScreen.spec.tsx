import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockRefetchDraws = jest.fn().mockResolvedValue({});
const mockRefetchJackpot = jest.fn().mockResolvedValue({});

let mockDraws = {
  latestDraw: null as any,
  pastDraws: [] as any[],
  isLoading: true,
  isError: false,
  error: null as unknown,
  refetch: mockRefetchDraws,
};

let mockJackpot = {
  jackpot: null as number | null,
  drawNumber: null as string | null,
  displayDate: null as string | null,
  isLoading: true,
  refetch: mockRefetchJackpot,
};

jest.mock('./useDraws', () => ({
  useDraws: () => mockDraws,
}));

jest.mock('./useJackpot', () => ({
  useJackpot: () => mockJackpot,
}));

jest.mock('@shopify/flash-list', () => {
  const { FlatList } = require('react-native');
  return { FlashList: FlatList };
});

import { ResultsScreen } from './resultsScreen';
import { lightColors } from '@/lib/theme';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

const sampleDraw = {
  drawNumber: 3907,
  date: '2026-03-17',
  time: '23:10',
  numbers: [3, 7, 15, 22, 29, 34],
  strongNumber: 5,
  totalPrizes: 12325873,
};

const sampleDraw2 = {
  drawNumber: 3906,
  date: '2026-03-14',
  time: '23:10',
  numbers: [1, 8, 12, 19, 25, 37],
  strongNumber: 2,
  totalPrizes: 8500000,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockDraws = { latestDraw: null, pastDraws: [], isLoading: true, refetch: mockRefetchDraws };
  mockJackpot = { jackpot: null, drawNumber: null, displayDate: null, isLoading: true, refetch: mockRefetchJackpot };
});

describe('ResultsScreen', () => {
  it('shows a loading bar instead of skeletons until loading finishes', () => {
    const { getByTestId, queryByTestId, queryByText, rerender } = render(<ResultsScreen />, {
      wrapper: createWrapper(),
    });

    expect(getByTestId('results-loading-bar')).toBeTruthy();
    expect(getByTestId('results-loading-bar').props.style.position).toBe('absolute');
    expect(queryByTestId('jackpot-skeleton')).toBeNull();
    expect(queryByTestId('draw-card-skeleton')).toBeNull();
    expect(queryByText('No draw results yet')).toBeNull();

    mockDraws = { ...mockDraws, isLoading: false };
    rerender(<ResultsScreen />);
    expect(getByTestId('results-loading-bar')).toBeTruthy();

    mockJackpot = { ...mockJackpot, isLoading: false };
    rerender(<ResultsScreen />);
    expect(queryByTestId('results-loading-bar')).toBeNull();
  });

  it('renders draw cards when data available', () => {
    // Pin to a non-draw day (Wednesday) so the 'Latest Draw' section is shown
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-23T10:00:00+02:00'));
    mockDraws = { latestDraw: sampleDraw, pastDraws: [sampleDraw2], isLoading: false, refetch: mockRefetchDraws };
    mockJackpot = { jackpot: 22000000, drawNumber: '3908', displayDate: '22/03/26', isLoading: false, refetch: mockRefetchJackpot };

    const { getByText } = render(<ResultsScreen />, { wrapper: createWrapper() });

    expect(getByText('Draw #3907')).toBeTruthy();
    expect(getByText('Latest Draw')).toBeTruthy();
    expect(getByText('Next Jackpot')).toBeTruthy();
    jest.useRealTimers();
  });

  it('pull-to-refresh triggers refetch', async () => {
    mockDraws = { latestDraw: sampleDraw, pastDraws: [], isLoading: false, refetch: mockRefetchDraws };
    mockJackpot = { jackpot: 22000000, drawNumber: '3908', displayDate: null, isLoading: false, refetch: mockRefetchJackpot };

    const { UNSAFE_getByType } = render(<ResultsScreen />, { wrapper: createWrapper() });

    const { RefreshControl } = require('react-native');
    const refreshControl = UNSAFE_getByType(RefreshControl);
    expect(refreshControl.props.colors).toEqual([lightColors.primary]);
    expect(refreshControl.props.tintColor).toBe(lightColors.primary);
    expect(refreshControl.props.progressBackgroundColor).toBe(lightColors.surface);
    fireEvent(refreshControl, 'refresh');

    await waitFor(() => {
      expect(mockRefetchDraws).toHaveBeenCalled();
      expect(mockRefetchJackpot).toHaveBeenCalled();
      expect(UNSAFE_getByType(RefreshControl).props.refreshing).toBe(false);
    });
  });
});

test('offers a retry instead of "no results" when the draws fetch failed', () => {
  mockDraws = {
    latestDraw: null,
    pastDraws: [],
    isLoading: false,
    isError: true,
    error: new Error('offline'),
    refetch: mockRefetchDraws,
  };
  mockJackpot = { ...mockJackpot, isLoading: false };

  const { getByTestId, getByLabelText, queryByText } = render(
    <QueryClientProvider client={new QueryClient()}>
      <ResultsScreen />
    </QueryClientProvider>,
  );

  expect(getByTestId('fetch-error-state')).toBeTruthy();
  expect(queryByText('No draw results yet')).toBeNull();

  fireEvent.press(getByLabelText('Try again'));
  expect(mockRefetchDraws).toHaveBeenCalled();
});
