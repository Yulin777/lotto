import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockRefetchDraws = jest.fn().mockResolvedValue({});
const mockRefetchJackpot = jest.fn().mockResolvedValue({});

let mockDraws = {
  latestDraw: null as any,
  pastDraws: [] as any[],
  isLoading: true,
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

// The prize table has its own tests; here it must not reach the network.
jest.mock('./useDrawPrizes', () => ({
  useDrawPrizes: () => ({ views: [], isLoading: false, isError: false, hasDrawPrizes: false }),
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
  function Wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  return Wrapper;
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
  it('shows a loading bar instead of skeletons until loading finishes', async () => {
    const { getByTestId, queryByTestId, queryByText, rerender } = await render(<ResultsScreen />, {
      wrapper: createWrapper(),
    });

    expect(getByTestId('results-loading-bar')).toBeTruthy();
    expect(getByTestId('results-loading-bar').props.style.position).toBe('absolute');
    expect(queryByTestId('jackpot-skeleton')).toBeNull();
    expect(queryByTestId('draw-card-skeleton')).toBeNull();
    expect(queryByText('No draw results yet')).toBeNull();

    mockDraws = { ...mockDraws, isLoading: false };
    await rerender(<ResultsScreen />);
    expect(getByTestId('results-loading-bar')).toBeTruthy();

    mockJackpot = { ...mockJackpot, isLoading: false };
    await rerender(<ResultsScreen />);
    expect(queryByTestId('results-loading-bar')).toBeNull();
  });

  it('renders draw cards when data available', async () => {
    // Pin to a non-draw day (Wednesday) so the 'Latest Draw' section is shown
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-23T10:00:00+02:00'));
    mockDraws = { latestDraw: sampleDraw, pastDraws: [sampleDraw2], isLoading: false, refetch: mockRefetchDraws };
    mockJackpot = { jackpot: 22000000, drawNumber: '3908', displayDate: '22/03/26', isLoading: false, refetch: mockRefetchJackpot };

    const { getByText } = await render(<ResultsScreen />, { wrapper: createWrapper() });

    expect(getByText('Draw #3907')).toBeTruthy();
    expect(getByText('Latest Draw')).toBeTruthy();
    expect(getByText('Next Jackpot')).toBeTruthy();
    jest.useRealTimers();
  });

  it('pull-to-refresh triggers refetch', async () => {
    mockDraws = { latestDraw: sampleDraw, pastDraws: [], isLoading: false, refetch: mockRefetchDraws };
    mockJackpot = { jackpot: 22000000, drawNumber: '3908', displayDate: null, isLoading: false, refetch: mockRefetchJackpot };

    const { container } = await render(<ResultsScreen />, { wrapper: createWrapper() });

    // v14 renders host elements only, so RefreshControl is no longer a node of
    // its own. The scroll host still carries it as a prop, so the tint pins stay:
    // they are read off the element the scroll view was given.
    const scrolls = container.queryAll((node) => node.type === 'RCTScrollView');
    expect(scrolls).toHaveLength(1);
    type RefreshControlElement = {
      props: { tintColor: string; colors: string[]; progressBackgroundColor: string };
    };
    const refreshControl = scrolls[0].props.refreshControl as RefreshControlElement;
    expect(refreshControl.props.colors).toEqual([lightColors.primary]);
    expect(refreshControl.props.tintColor).toBe(lightColors.primary);
    expect(refreshControl.props.progressBackgroundColor).toBe(lightColors.surface);
    const refreshHosts = container.queryAll((node) => node.type === 'RCTRefreshControl');
    expect(refreshHosts).toHaveLength(1);
    await fireEvent(refreshHosts[0], 'refresh');

    await waitFor(() => {
      expect(mockRefetchDraws).toHaveBeenCalled();
      expect(mockRefetchJackpot).toHaveBeenCalled();
    });
    // Settled: the element the scroll view now holds is no longer refreshing.
    const settled = container.queryAll((node) => node.type === 'RCTScrollView')[0]
      .props.refreshControl as { props: { refreshing: boolean } };
    expect(settled.props.refreshing).toBe(false);
  });
});
