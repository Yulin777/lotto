import React from 'react';
import { Text } from 'react-native';
import { render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
// Imported before the mocks on purpose: jest.mock is hoisted above these anyway, and
// the factories only read the mock functions when a query runs.
import { useDrawPrizes } from './useDrawPrizes';

const mockSelect = jest.fn();
const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => mockSelect() }) }),
    rpc: () => mockRpc(),
  },
}));

function Probe({ drawNumber }: { drawNumber: number | null }) {
  const { views, hasDrawPrizes } = useDrawPrizes(drawNumber);
  return <Text>{`${views.find((v) => v.tier === '6')?.lastDraw ?? 'none'}|${hasDrawPrizes}`}</Text>;
}

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useDrawPrizes', () => {
  beforeEach(() => {
    mockSelect.mockReset();
    mockRpc.mockReset();
  });

  it('joins the draw rows with the medians', async () => {
    mockSelect.mockResolvedValue({
      data: [{ game: 'lotto', tier: '6', winners: 2, prize_per_winner: 125_000 }],
      error: null,
    });
    mockRpc.mockResolvedValue({
      data: [{ game: 'lotto', tier: '6', draws_with_winners: 12, median_prize: 150_000 }],
      error: null,
    });

    const { getByText } = await render(<Probe drawNumber={3999} />, { wrapper });
    await waitFor(() => expect(getByText('125000|true')).toBeTruthy());
  });

  it('does not query without a draw number', async () => {
    await render(<Probe drawNumber={null} />, { wrapper });
    expect(mockSelect).not.toHaveBeenCalled();
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('reports no stored prizes when the draw has no rows yet', async () => {
    mockSelect.mockResolvedValue({ data: [], error: null });
    mockRpc.mockResolvedValue({ data: [], error: null });

    const { getByText } = await render(<Probe drawNumber={4000} />, { wrapper });
    await waitFor(() => expect(getByText('none|false')).toBeTruthy());
  });
});
