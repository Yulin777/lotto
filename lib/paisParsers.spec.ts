import * as entry from './paisParser';
import { parseLottoResults } from './paisResults';
import { parseNextJackpot } from './paisJackpot';
import { parseArchiveJsonLd } from './paisArchive';

// The split is a move, not a rewrite: the entry point must keep handing out the
// same functions, so every existing import keeps its behavior (#112).
describe('paisParser entry point (#112)', () => {
  it('re-exports the results and jackpot parsers from their own modules', () => {
    expect(entry.parseLottoResults).toBe(parseLottoResults);
    expect(entry.parseNextJackpot).toBe(parseNextJackpot);
  });

  it('keeps an empty document a clean error instead of throwing', () => {
    const result = parseLottoResults('<html><body></body></html>');
    expect(result.ok).toBe(false);
  });

  it('exposes the archive parser from the split module', () => {
    expect(typeof parseArchiveJsonLd).toBe('function');
  });
});
