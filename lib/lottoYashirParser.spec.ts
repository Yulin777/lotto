import { readFileSync } from 'fs';
import { join } from 'path';
import { parseLottoYashir, formatSalesClose } from './lottoYashirParser';

const fixture = readFileSync(join(__dirname, 'fixtures', 'lottoYashirResults.html'), 'utf8');

describe('parseLottoYashir', () => {
  it('parses the latest draws from the embedded page data', () => {
    const result = parseLottoYashir(fixture);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.draws).toHaveLength(20);
    expect(result.data.draws.slice(0, 3)).toEqual([
      { drawNumber: 3999, date: '2026-12-29', time: '23:15', numbers: [5, 13, 19, 24, 31, 34], strongNumber: 5, totalPrizes: 0, extra: [5, 4, 2, 4, 7, 7] },
      { drawNumber: 3998, date: '2026-12-26', time: '23:13', numbers: [15, 18, 21, 26, 27, 37], strongNumber: 6, totalPrizes: 0, extra: [2, 1, 3, 2, 1, 1] },
      { drawNumber: 3997, date: '2026-12-22', time: '23:11', numbers: [8, 13, 17, 20, 23, 35], strongNumber: 5, totalPrizes: 0, extra: [7, 5, 4, 4, 4, 7] },
    ]);
  });

  it('parses the upcoming draw and jackpots', () => {
    const result = parseLottoYashir(fixture);
    expect(result.ok && result.data.next).toEqual({
      drawNumber: 4000,
      jackpot: 5_000_000,
      doubleJackpot: 10_000_000,
      salesClose: 'שבת, 02/01/2027 בשעה 22:45',
      salesCloseAt: '2027-01-02T20:45:00.000Z',
    });
  });

  it('rejects a page without the draw list', () => {
    expect(parseLottoYashir('<html></html>').ok).toBe(false);
  });

  it('rejects invalid numbers', () => {
    const bad = fixture.replace('\\"numbers\\":[5,13,19,24,31,34]', '\\"numbers\\":[5,13,19,24,31,38]');
    expect(bad).not.toBe(fixture);
    const result = parseLottoYashir(bad);
    expect(result.ok).toBe(false);
  });

  it('formats sales close in Israel time', () => {
    expect(formatSalesClose('2026-12-29T20:45:00.000Z')).toBe('שלישי, 29/12/2026 בשעה 22:45');
  });
});
