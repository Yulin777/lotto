import React from 'react';
import { Text } from 'react-native';
import { render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// #65: Expert Pick used useDraws, which stops at the latest 50 draws. It now
// reads every 6-of-37 draw (max_number = 37), in pages of 1,000.

const mockRange = jest.fn();
const mockEq = jest.fn();

jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: (col: string, val: unknown) => {
          mockEq(col, val);
          return {
            order: () => ({
              range: (from: number, to: number) => mockRange(from, to),
            }),
          };
        },
      }),
    }),
  },
}));

import { useFullDrawHistory } from './useFullDrawHistory';

const row = (n: number) => ({
  draw_number: n,
  date: '2026-01-01',
  time: '23:10',
  numbers: [1, 2, 3, 4, 5, 6],
  strong_number: 1,
  total_prizes: 0,
  max_number: 37,
});

function Probe() {
  const { draws } = useFullDrawHistory();
  const oldest = draws.length > 0 ? draws[draws.length - 1].drawNumber : 'none';
  return <Text>{`${draws.length}:${oldest}`}</Text>;
}

describe('useFullDrawHistory (#65)', () => {
  it('reads all max_number = 37 draws across 1,000-row pages', async () => {
    mockRange.mockImplementation(async (from: number) => {
      if (from === 0) return { data: Array.from({ length: 1000 }, (_, i) => row(3999 - i)), error: null };
      if (from === 1000) return { data: Array.from({ length: 1000 }, (_, i) => row(2999 - i)), error: null };
      return { data: Array.from({ length: 536 }, (_, i) => row(1999 - i)), error: null };
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { getByText } = await render(
      <QueryClientProvider client={client}>
        <Probe />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(getByText('2536:1464')).toBeTruthy());
    expect(mockEq).toHaveBeenCalledWith('max_number', 37);
    expect(mockRange.mock.calls).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
  });

  // "Expert Pick uses this hook, not useDraws" used to be asserted here by reading
  // app/modal/guruPick.tsx. #319 moved that wiring into features/sets/useGuruPickScreen.ts,
  // so a text read of the screen proves nothing; the assertion now lives in
  // features/sets/guruPickModal.spec.tsx, where the modal is rendered and this hook is a
  // mock that records its calls.
});
