import * as fs from 'fs';
import * as path from 'path';
import { parsePaisDrawPage, mapPaisApiDraw, TIER_ORDER } from './paisDrawPrizes';

const page = fs.readFileSync(path.join(__dirname, 'fixtures', 'paisDraw3999.html'), 'utf-8');
const apiDraw = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'fixtures', 'paisApiDraw3744.json'), 'utf-8'),
);

function ldPage(properties: Record<string, string>, extraEvents: unknown[] = []): string {
  const additionalProperty = Object.entries(properties).map(([name, value]) => ({
    '@type': 'PropertyValue',
    name,
    value,
  }));
  const graph = [
    { '@type': 'Event', identifier: '4000', additionalProperty: [{ '@type': 'PropertyValue', name: 'מספר הגרלה', value: '4000' }] },
    { '@type': 'Event', identifier: '3999', additionalProperty },
    ...extraEvents,
  ];
  return `<html><head><script type="application/ld+json">${JSON.stringify({ '@graph': graph })}</script></head></html>`;
}

describe('parsePaisDrawPage', () => {
  it('reads every tier of a real Pais per-draw page', () => {
    const result = parsePaisDrawPage(page);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data.drawNumber).toBe(3999);
    expect(result.data.totalPrizes).toBe(17_092_443);

    const lotto = result.data.rows.filter((r) => r.game === 'lotto');
    const double = result.data.rows.filter((r) => r.game === 'double');
    const extra = result.data.rows.filter((r) => r.game === 'extra');
    expect(lotto).toHaveLength(8);
    expect(double).toHaveLength(8);
    expect(extra).toHaveLength(5);

    expect(lotto[0]).toEqual({ game: 'lotto', tier: '6+strong', winners: 0, prizePerWinner: 0 });
    expect(lotto[1]).toEqual({ game: 'lotto', tier: '6', winners: 2, prizePerWinner: 125_000 });
    expect(lotto[2]).toEqual({ game: 'lotto', tier: '5+strong', winners: 15, prizePerWinner: 4_819 });
    expect(double[0]).toEqual({ game: 'double', tier: '6+strong', winners: 1, prizePerWinner: 10_000_000 });
    expect(extra[4]).toEqual({ game: 'extra', tier: '2', winners: 26_717, prizePerWinner: 10 });
  });

  it('returns the rows in tier order, lotto before double before extra', () => {
    const result = parsePaisDrawPage(page);
    if (!result.ok) throw new Error(result.error.reason);
    const lottoTiers = result.data.rows.filter((r) => r.game === 'lotto').map((r) => r.tier);
    expect(lottoTiers).toEqual(TIER_ORDER.lotto);
  });

  it('ignores the upcoming draw node, which announces prizes but has no tiers', () => {
    // The fixture carries the real #next-event node for draw 4000 alongside draw 3999.
    const result = parsePaisDrawPage(page);
    if (!result.ok) throw new Error(result.error.reason);
    expect(result.data.drawNumber).toBe(3999);
    expect(result.data.rows.every((r) => r.tier !== '2' || r.game === 'extra')).toBe(true);
  });

  it('strips the /* */ comments Pais leaves inside the JSON', () => {
    const withComments = page.replace(
      '"@type":"PropertyValue"',
      '/* טבלת זכיות לוטו רגיל */"@type":"PropertyValue"',
    );
    const result = parsePaisDrawPage(withComments);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.rows.length).toBe(21);
  });

  it('rejects an empty page', () => {
    expect(parsePaisDrawPage('').ok).toBe(false);
  });

  it('rejects a page whose JSON-LD has no prize tiers', () => {
    const html = ldPage({ 'מספר הגרלה': '3999' });
    const result = parsePaisDrawPage(html);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.reason).toContain('No prize table');
  });

  it('skips an unknown tier label and keeps the rest', () => {
    const html = ldPage({
      'לוטו: 6 ניחושים': '2 זוכים | 125,000 ₪',
      'לוטו: 9 ניחושים': '1 זוכים | 5 ₪',
      'סך כל הפרסים שחולקו': '1,000 ₪',
    });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const result = parsePaisDrawPage(html);
    warn.mockRestore();
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.rows).toEqual([
      { game: 'lotto', tier: '6', winners: 2, prizePerWinner: 125_000 },
    ]);
    expect(result.data.totalPrizes).toBe(1_000);
  });

  it('skips an unreadable tier value and keeps the rest', () => {
    const html = ldPage({
      'לוטו: 6 ניחושים': '2 זוכים | 125,000 ₪',
      'לוטו: 5 ניחושים': 'לא פורסם',
    });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const result = parsePaisDrawPage(html);
    warn.mockRestore();
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.rows).toHaveLength(1);
  });

  it('fails when no lotto tier survives', () => {
    const html = ldPage({ 'אקסטרא: 6 ניחושים': '3 זוכים | 60,000 ₪' });
    const result = parsePaisDrawPage(html);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.reason).toContain('no lotto prize tiers');
  });
});

describe('mapPaisApiDraw', () => {
  it('maps a real API draw into the same tier shape', () => {
    const result = mapPaisApiDraw(apiDraw);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data.drawNumber).toBe(3744);
    expect(result.data.totalPrizes).toBe(8_395_492);
    expect(result.data.rows.filter((r) => r.game === 'lotto')).toHaveLength(8);
    expect(result.data.rows.filter((r) => r.game === 'double')).toHaveLength(8);
    // The API has no EXTRA table.
    expect(result.data.rows.some((r) => r.game === 'extra')).toBe(false);
    expect(result.data.rows[1]).toEqual({ game: 'lotto', tier: '6', winners: 0, prizePerWinner: 0 });
    expect(result.data.rows[2]).toEqual({ game: 'lotto', tier: '5+strong', winners: 13, prizePerWinner: 5_945 });
  });

  it('rejects a non-object', () => {
    expect(mapPaisApiDraw(null).ok).toBe(false);
    expect(mapPaisApiDraw([]).ok).toBe(false);
  });

  it('rejects a draw without a draw number', () => {
    const result = mapPaisApiDraw({ winTableReg: { six: { winners: 1, sumPrize: 10 } } });
    expect(result.ok).toBe(false);
  });

  it('rejects a draw without a lotto table', () => {
    const result = mapPaisApiDraw({ _id: 3000, winTableDouble: { six: { winners: 1, sumPrize: 10 } } });
    expect(result.ok).toBe(false);
  });
});
