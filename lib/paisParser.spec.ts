import * as fs from 'fs';
import * as path from 'path';
import { parseLottoResults, parseArchiveJsonLd } from './paisParser';

function loadFixture(name: string): string {
  return fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf-8');
}

describe('parseLottoResults', () => {
  describe('single draw fixture', () => {
    it('parses 1 draw result from singleDraw.html', () => {
      const html = loadFixture('singleDraw.html');
      const result = parseLottoResults(html);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data).toHaveLength(1);
    });

    it('extracts correct fields from single draw', () => {
      const html = loadFixture('singleDraw.html');
      const result = parseLottoResults(html);
      if (!result.ok) throw new Error('Expected ok');
      const draw = result.data[0];
      expect(draw.drawNumber).toBe(3907);
      expect(draw.date).toBe('2026-03-17');
      expect(draw.time).toBe('23:10');
      expect(draw.numbers).toEqual([3, 17, 19, 23, 31, 35]);
      expect(draw.strongNumber).toBe(4);
      expect(draw.totalPrizes).toBe(12325873);
    });
  });

  describe('multi draw fixture', () => {
    it('parses exactly 10 draws from multiDraw.html', () => {
      const html = loadFixture('multiDraw.html');
      const result = parseLottoResults(html);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data).toHaveLength(10);
    });

    it('first draw is 3907, last draw is 3898', () => {
      const html = loadFixture('multiDraw.html');
      const result = parseLottoResults(html);
      if (!result.ok) throw new Error('Expected ok');
      expect(result.data[0].drawNumber).toBe(3907);
      expect(result.data[9].drawNumber).toBe(3898);
    });

    it('all draws have 6 sorted numbers in range 1-37', () => {
      const html = loadFixture('multiDraw.html');
      const result = parseLottoResults(html);
      if (!result.ok) throw new Error('Expected ok');
      for (const draw of result.data) {
        expect(draw.numbers).toHaveLength(6);
        expect(draw.numbers).toEqual([...draw.numbers].sort((a, b) => a - b));
        for (const n of draw.numbers) {
          expect(n).toBeGreaterThanOrEqual(1);
          expect(n).toBeLessThanOrEqual(37);
        }
      }
    });

    it('all draws have strongNumber in range 1-7', () => {
      const html = loadFixture('multiDraw.html');
      const result = parseLottoResults(html);
      if (!result.ok) throw new Error('Expected ok');
      for (const draw of result.data) {
        expect(draw.strongNumber).toBeGreaterThanOrEqual(1);
        expect(draw.strongNumber).toBeLessThanOrEqual(7);
      }
    });
  });

  describe('error cases', () => {
    it('returns err for malformed HTML with descriptive reason', () => {
      const html = loadFixture('malformed.html');
      const result = parseLottoResults(html);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.reason).toContain('failed validation');
        expect(result.error.skippedErrors).toBeDefined();
        expect(result.error.skippedErrors!.length).toBeGreaterThan(0);
      }
    });

    it('returns err for empty string', () => {
      const result = parseLottoResults('');
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.reason).toBe('Empty HTML input');
      }
    });

    it('returns err for HTML with no <li> items', () => {
      const html = loadFixture('emptyResponse.html');
      const result = parseLottoResults(html);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.reason).toContain('No draw items found');
      }
    });
  });

  describe('validation edge cases', () => {
    it('rejects draw with out-of-range number (38)', () => {
      const html = makeDrawHtml({ numbers: [1, 5, 10, 20, 30, 38] });
      const result = parseLottoResults(html);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.reason).toContain('out of range');
      }
    });

    it('rejects draw with duplicate numbers', () => {
      const html = makeDrawHtml({ numbers: [1, 1, 10, 20, 30, 35] });
      const result = parseLottoResults(html);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.reason).toContain('duplicate');
      }
    });

    it('rejects draw with wrong count of numbers (5)', () => {
      const html = makeDrawHtml({ numbers: [1, 5, 10, 20, 30] });
      const result = parseLottoResults(html);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.reason).toContain('expected 6 numbers');
      }
    });

    it('rejects draw with strongNumber out of range (8)', () => {
      const html = makeDrawHtml({ strongNumber: 8 });
      const result = parseLottoResults(html);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.reason).toContain('out of range');
      }
    });

    it('parses Hebrew currency correctly', () => {
      const html = makeDrawHtml({ totalPrizes: '12,325,873 ₪' });
      const result = parseLottoResults(html);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data[0].totalPrizes).toBe(12325873);
      }
    });
  });
});

/** Helper to generate a single-draw HTML for edge case tests */
function makeDrawHtml(opts: {
  drawNumber?: number;
  date?: string;
  time?: string;
  numbers?: number[];
  strongNumber?: number;
  totalPrizes?: string;
} = {}): string {
  const {
    drawNumber = 9999,
    date = '01/01/26',
    time = '22:00',
    numbers = [1, 5, 10, 20, 30, 35],
    strongNumber = 3,
    totalPrizes = '1,000,000 ₪',
  } = opts;
  const numLis = numbers.map((n) => `<li>${n}</li>`).join('');
  return `<ol><li><div class="result_item">
    <div class="draw_number"><span>הגרלה מס'</span><strong>${drawNumber}</strong></div>
    <div class="date_and_time"><span class="date">${date}</span><span class="time">${time}</span></div>
    <div class="winning_numbers"><ul>${numLis}</ul></div>
    <div class="strong_number"><span>מספר חזק</span><strong>${strongNumber}</strong></div>
    <div class="total_prizes"><span>סה"כ פרסים</span><strong>${totalPrizes}</strong></div>
  </div></li></ol>`;
}

describe('parseArchiveJsonLd', () => {
  it('parses the latest draws from the Pais archive JSON-LD fixture', () => {
    const result = parseArchiveJsonLd(loadFixture('archiveLdJson.html'));
    if (!result.ok) throw new Error(`Expected ok: ${result.error.reason}`);
    expect(result.data.length).toBeGreaterThanOrEqual(3);
    expect(result.data[0]).toEqual({
      drawNumber: 3998,
      date: '2026-12-26',
      time: '23:13',
      numbers: [15, 18, 21, 26, 27, 37],
      strongNumber: 6,
      totalPrizes: 17799692,
    });
    expect(result.data[1]).toMatchObject({
      drawNumber: 3997,
      date: '2026-12-22',
      numbers: [8, 13, 17, 20, 23, 35],
      strongNumber: 5,
    });
    // newest first
    const nums = result.data.map((d) => d.drawNumber);
    expect(nums).toEqual([...nums].sort((a, b) => b - a));
  });

  it('fails on the Pais server-error page', () => {
    const result = parseArchiveJsonLd('<html><head><title>מפעל הפיס - שגיאה בשרת</title></head></html>');
    expect(result.ok).toBe(false);
  });

  it('fails on empty input', () => {
    expect(parseArchiveJsonLd('').ok).toBe(false);
  });
});
