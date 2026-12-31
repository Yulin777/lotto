# Split filterEngine by responsibility (2026-12-31)

`filterEngine.ts` keeps generation; draw statistics moved to `filterStats.ts` and the acceptance rules to `filterPredicates.ts`, re-exported from the engine (#112). Main's history-scale change stays in the moved helpers: the co-occurrence weight is scaled to a 50-draw window so Expert Pick keeps its strength on the full history (#65).
