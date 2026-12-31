import { fetchRevealedMatches } from './matchHistoryRepository';

const mockOrder = jest.fn();
const mockEq = jest.fn(() => ({ order: mockOrder }));
const mockSelect = jest.fn((_columns: string) => ({ eq: mockEq }));

jest.mock('@/lib/supabase', () => ({
  supabase: { from: () => ({ select: (columns: string) => mockSelect(columns) }) },
}));

// The analytics history query moved into a repository and now maps through the
// shared mapper (#57). Pinned here so the move and the mapper cannot drift apart.
describe('fetchRevealedMatches', () => {
  beforeEach(() => jest.clearAllMocks());

  it('reads every revealed match, oldest draw first', async () => {
    mockOrder.mockResolvedValue({ data: [], error: null });
    await fetchRevealedMatches();
    expect(mockSelect).toHaveBeenCalledWith('*');
    expect(mockEq).toHaveBeenCalledWith('revealed', true);
    expect(mockOrder).toHaveBeenCalledWith('draw_number', { ascending: true });
  });

  it('maps rows through the shared mapper, defaulting what the row omits', async () => {
    mockOrder.mockResolvedValue({
      data: [
        { id: 'm1', draw_number: 2311, matched_numbers: null, percentile: null },
        { id: 'm2', draw_number: 2312, matched_numbers: [1, 2], percentile: 40 },
      ],
      error: null,
    });
    const rows = await fetchRevealedMatches();
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ drawNumber: 2311, matchedNumbers: [], percentile: 0 });
    expect(rows[1]).toMatchObject({ drawNumber: 2312, matchedNumbers: [1, 2], percentile: 40 });
  });

  it('throws instead of returning an empty list when the query fails', async () => {
    const failure = new Error('boom');
    mockOrder.mockResolvedValue({ data: null, error: failure });
    await expect(fetchRevealedMatches()).rejects.toBe(failure);
  });
});
