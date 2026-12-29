import * as fs from 'fs';
import * as path from 'path';
import { parseNextJackpot } from './paisParser';

const fixture = fs.readFileSync(path.join(__dirname, 'fixtures', 'lottoPageLdJson.html'), 'utf-8');

function page(props: Record<string, string>): string {
  const additionalProperty = Object.entries(props).map(([name, value]) => ({ '@type': 'PropertyValue', name, value }));
  return `<script type="application/ld+json">${JSON.stringify({ '@graph': [{ '@type': 'Event', additionalProperty }] })}</script>`;
}

describe('parseNextJackpot', () => {
  it('reads draw 3999 jackpot and Double Lotto amount from the Pais Lotto page', () => {
    const result = parseNextJackpot(fixture);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.drawNumber).toBe(3999);
    expect(result.data.jackpot).toBe(5_000_000);
    expect(result.data.doubleJackpot).toBe(10_000_000);
    expect(result.data.salesClose).toContain('29/12/2026');
  });

  it('returns null Double Lotto amount when not published', () => {
    const result = parseNextJackpot(page({ 'מספר הגרלה': '4000', 'פרס ראשון (לוטו)': '8,000,000 ₪' }));
    expect(result.ok && result.data).toEqual({ drawNumber: 4000, jackpot: 8_000_000, doubleJackpot: null, salesClose: null });
  });

  it('ignores the generic prize-range text and pages without a jackpot', () => {
    expect(parseNextJackpot('<html><body>בין 5 מיליון ₪ עד 40 מיליון ₪</body></html>').ok).toBe(false);
  });

  it('fails when the draw number is missing', () => {
    expect(parseNextJackpot(page({ 'פרס ראשון (לוטו)': '5,000,000 ₪' })).ok).toBe(false);
  });

  it('fails on empty input', () => {
    expect(parseNextJackpot('').ok).toBe(false);
  });
});
