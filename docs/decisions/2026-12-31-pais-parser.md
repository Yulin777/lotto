# Split paisParser into results, archive and jackpot parsers (2026-12-31)

`lib/paisParser.ts` split into results, archive and jackpot parsers over a shared `paisTypes.ts`, with the old module as the re-exporting entry point (#112).
