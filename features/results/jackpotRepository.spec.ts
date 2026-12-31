import { fetchNextJackpot } from './jackpotRepository';

const mockMaybeSingle = jest.fn();
const mockEq = jest.fn(() => ({ maybeSingle: mockMaybeSingle }));
const mockSelect = jest.fn((_columns: string) => ({ eq: mockEq }));

jest.mock('@/lib/supabase', () => ({
  supabase: { from: () => ({ select: (columns: string) => mockSelect(columns) }) },
}));

// The jackpot query moved into a repository (#57). These pin the query and the
// row-to-app mapping, so a change in either shows up here.
describe('fetchNextJackpot', () => {
  beforeEach(() => jest.clearAllMocks());

  it('asks for the single announced row and the columns the banner shows', async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });
    await fetchNextJackpot();
    expect(mockSelect).toHaveBeenCalledWith(
      'draw_number, jackpot, double_jackpot, sales_close, sales_close_at',
    );
    expect(mockEq).toHaveBeenCalledWith('id', 1);
  });

  it('maps a row, coercing the numerics and keeping the close instants as strings', async () => {
    mockMaybeSingle.mockResolvedValue({
      data: {
        draw_number: '2312',
        jackpot: '8000000',
        double_jackpot: null,
        sales_close: '2027-01-05T20:45:00.000Z',
        sales_close_at: '2027-01-05T20:45:00.000Z',
      },
      error: null,
    });
    await expect(fetchNextJackpot()).resolves.toEqual({
      jackpot: 8000000,
      doubleJackpot: null,
      drawNumber: 2312,
      salesClose: '2027-01-05T20:45:00.000Z',
      announcedCloseIso: '2027-01-05T20:45:00.000Z',
    });
  });

  it('returns nulls when the table has no row, and throws on an error', async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });
    await expect(fetchNextJackpot()).resolves.toEqual({
      jackpot: null,
      doubleJackpot: null,
      drawNumber: null,
      salesClose: null,
      announcedCloseIso: null,
    });
    const failure = new Error('boom');
    mockMaybeSingle.mockResolvedValue({ data: null, error: failure });
    await expect(fetchNextJackpot()).rejects.toBe(failure);
  });
});
