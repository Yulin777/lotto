import React from 'react';
import { Text } from 'react-native';
import { render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
// Imported before the mock on purpose: jest.mock is hoisted above these anyway.
import { useFullDrawHistory } from './useFullDrawHistory';

jest.mock('./drawsRepository', () => ({
  fetchAllDraws: () => Promise.reject(new Error('offline')),
}));

function Probe() {
  const { draws, isFallback } = useFullDrawHistory();
  return <Text>{`${draws.length > 1000 ? 'history' : 'none'}|${String(isFallback)}`}</Text>;
}

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useFullDrawHistory without a network (#159)', () => {
  it('falls back to the bundled snapshot instead of handing back nothing', async () => {
    // A first launch offline used to leave Expert Pick with no draws and a blocked
    // Generate button.
    const { getByText } = render(<Probe />, { wrapper });
    await waitFor(() => expect(getByText('history|true')).toBeTruthy());
  });
});
