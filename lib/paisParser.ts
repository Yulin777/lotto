// The Pais parsers, split into results, archive and jackpot modules (#112).
// This entry point keeps the imports used by the Edge Functions and specs unchanged.

export type { ParseError } from './paisTypes.ts';
export { parseLottoResults } from './paisResults.ts';
export { parseArchiveJsonLd } from './paisArchive.ts';
export { parseNextJackpot } from './paisJackpot.ts';
export type { NextJackpot } from './paisJackpot.ts';
