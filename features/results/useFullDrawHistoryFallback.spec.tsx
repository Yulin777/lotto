import React from 'react';
import { Text } from 'react-native';
import { render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
// Imported before the mock on purpose: jest.mock is hoisted above these anyway.
import { useFullDrawHistory } from './useFullDrawHistory';

let mockFetch: () => Promise<unknown[]> = () => Promise.reject(new Error('offline'));

jest.mock('./drawsRepository', () => ({
  fetchAllDraws: () => mockFetch(),
}));

function Probe() {
  const { draws, isFallback } = useFullDrawHistory();
  return <Text>{`${draws.length > 1000 ? 'history' : 'none'}|${String(isFallback)}`}</Text>;
}

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  mockFetch = () => Promise.reject(new Error('offline'));
});

describe('useFullDrawHistory without a network (#159)', () => {
  it('falls back to the bundled snapshot instead of handing back nothing', async () => {
    // A first launch offline used to leave Expert Pick with no draws and a blocked
    // Generate button.
    const { getByText } = await render(<Probe />, { wrapper });
    await waitFor(() => expect(getByText('history|true')).toBeTruthy());
  });

  it('treats an empty successful result as no live data, not as an empty history', async () => {
    // A database that answers with zero rows used to leave the screen blocked with
    // nothing explaining it, because the offline banner is gated on the error case.
    mockFetch = () => Promise.resolve([]);
    const { getByText } = await render(<Probe />, { wrapper });
    await waitFor(() => expect(getByText('history|true')).toBeTruthy());
  });

  it('uses live draws when the fetch works, and says it is not the snapshot', async () => {
    mockFetch = () => Promise.resolve([
      { drawNumber: 3999, date: '2026-12-29', time: '23:15', numbers: [5, 13, 19, 24, 31, 34], strongNumber: 5, totalPrizes: 0 },
    ]);
    const { getByText } = await render(<Probe />, { wrapper });
    await waitFor(() => expect(getByText('none|false')).toBeTruthy());
  });
});
