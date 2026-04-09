# Story 3.1: Pais HTML Parser & Draw Data Types

Status: done

## Story

As a developer,
I want a robust parser that extracts draw results from Pais.co.il HTML,
So that the pipeline has a reliable, testable data extraction layer.

## Acceptance Criteria

1. **AC1:** `lib/paisParser.ts` exports a `parseLottoResults(html: string): Result<DrawResult[], ParseError>` function that extracts draw results from raw HTML returned by Pais `showMoreResults.aspx` (AR10, FR23)
2. **AC2:** Parser extracts for each draw: `drawNumber`, `date` (ISO 8601), `time`, `numbers` (sorted ascending, length 6, range 1-37), `strongNumber` (1-7), `totalPrizes` (FR24)
3. **AC3:** Parser returns `Result<DrawResult[], ParseError>` — never throws (AR14)
4. **AC4:** Parser validates each draw: numbers in range 1-37, no duplicates, exactly 6 numbers, strongNumber in range 1-7. Invalid draws are skipped with the error logged in the ParseError details, not halting the entire batch.
5. **AC5:** `DrawResult` interface in `lib/types.ts` is already defined with all required fields — verify it matches parser output and extend if needed
6. **AC6:** `ParseError` type defined in `lib/paisParser.ts` with structured error information (reason string, optional raw HTML snippet for debugging)
7. **AC7:** `lib/fixtures/` contains real Pais HTML snapshots: at least `singleDraw.html` (1 result), `multiDraw.html` (10 results), `malformed.html` (broken/incomplete HTML)
8. **AC8:** `lib/paisParser.spec.ts` has fixture tests: valid single-draw HTML -> 1 correct DrawResult, valid multi-draw HTML -> correct count of DrawResults with correct values, malformed HTML -> ParseError, empty string -> ParseError, partial data (missing fields) -> ParseError or skipped draw
9. **AC9:** Tests verify parser extracts exactly the correct number of draws from multi-draw HTML responses (e.g., amount=10 returns 10 DrawResults) (AR20)
10. **AC10:** Parser is pure TypeScript with zero Deno/Node/React Native dependencies — importable by both Jest tests and Supabase Edge Functions (AR10)
11. **AC11:** Parser handles Hebrew text and currency formatting in totalPrizes (strips commas, currency symbols, extracts numeric value)
12. **AC12:** Date parsing converts from Pais format (DD/MM/YY) to ISO 8601 (YYYY-MM-DD)

## Tasks / Subtasks

- [ ] Task 1: Capture real Pais HTML fixtures (AC: #7)
  - [ ] 1.1 Fetch `https://www.pais.co.il/lotto/showMoreResults.aspx?fromIndex=0&amount=1` and save response to `lib/fixtures/singleDraw.html`
  - [ ] 1.2 Fetch `https://www.pais.co.il/lotto/showMoreResults.aspx?fromIndex=0&amount=10` and save response to `lib/fixtures/multiDraw.html`
  - [ ] 1.3 Create `lib/fixtures/malformed.html` with intentionally broken HTML (missing number elements, truncated tags, missing strong number)
  - [ ] 1.4 Create `lib/fixtures/emptyResponse.html` with empty/minimal HTML (no draw items)
  - [ ] 1.5 Verify fixtures are committed and readable by Jest (add `*.html` to any relevant ignore patterns if needed, ensure `jest.config` doesn't exclude `lib/fixtures/`)

- [ ] Task 2: Define ParseError type (AC: #6)
  - [ ] 2.1 In `lib/paisParser.ts`, define `ParseError` interface: `{ reason: string; rawSnippet?: string }`
  - [ ] 2.2 Export `ParseError` from the module

- [ ] Task 3: Implement HTML parser (AC: #1, #2, #3, #4, #10, #11, #12)
  - [ ] 3.1 Create `lib/paisParser.ts` with `parseLottoResults(html: string): Result<DrawResult[], ParseError>`
  - [ ] 3.2 Parse the HTML `<ol>` / `<li>` structure from `showMoreResults.aspx` — extract draw number, date, time, numbers, strong number, total prizes from each list item
  - [ ] 3.3 Use regex-based extraction (no DOM parser dependency) to keep zero external dependencies. The HTML is structured and predictable enough for regex. If regex proves fragile during implementation, evaluate a lightweight HTML parser that works in both Deno and Node (but prefer regex first for zero deps).
  - [ ] 3.4 Convert date from DD/MM/YY to ISO 8601 YYYY-MM-DD (assume 20XX century for YY values)
  - [ ] 3.5 Parse totalPrizes: strip Hebrew currency symbols, commas, whitespace; convert to number
  - [ ] 3.6 Sort extracted numbers ascending
  - [ ] 3.7 Validate each draw: exactly 6 numbers, all in 1-37, no duplicates, strongNumber in 1-7
  - [ ] 3.8 On validation failure for a single draw: skip that draw, collect the error. If ALL draws fail validation, return `err(ParseError)`. If some succeed, return `ok(validDraws)` (partial success is acceptable).
  - [ ] 3.9 On HTML structure parse failure (no draws found at all, unrecognizable format): return `err(ParseError)` with descriptive reason
  - [ ] 3.10 Ensure zero imports from `react-native`, `expo-*`, `deno`, or Node built-ins (pure TS only)

- [ ] Task 4: Verify DrawResult type alignment (AC: #5)
  - [ ] 4.1 Check `lib/types.ts` — `DrawResult` already has `drawNumber`, `date`, `time`, `numbers`, `strongNumber`, `totalPrizes`. Confirm these match the parser output exactly.
  - [ ] 4.2 If any field type adjustments are needed (e.g., `totalPrizes` is `number` but Pais returns string), document the mapping in the parser

- [ ] Task 5: Write unit tests with fixtures (AC: #8, #9)
  - [ ] 5.1 Create `lib/paisParser.spec.ts`
  - [ ] 5.2 Test: `singleDraw.html` -> returns `ok` with exactly 1 DrawResult, verify all fields (drawNumber, date in ISO format, time, 6 sorted numbers in range, strongNumber in range, totalPrizes as number)
  - [ ] 5.3 Test: `multiDraw.html` -> returns `ok` with exactly 10 DrawResults, verify first and last draw have correct values
  - [ ] 5.4 Test: `malformed.html` -> returns `err` with descriptive ParseError
  - [ ] 5.5 Test: empty string input -> returns `err`
  - [ ] 5.6 Test: HTML with no `<li>` items -> returns `err`
  - [ ] 5.7 Test: numbers validation — inject HTML with out-of-range number (e.g., 38) -> that draw is skipped or error returned
  - [ ] 5.8 Test: duplicate number in a draw -> that draw is skipped or error returned
  - [ ] 5.9 Test: wrong count of numbers (5 instead of 6) -> that draw is skipped or error returned
  - [ ] 5.10 Test: strongNumber out of range (e.g., 8) -> that draw is skipped or error returned
  - [ ] 5.11 Test: totalPrizes parsing — Hebrew currency "12,325,873 ₪" -> 12325873

- [ ] Task 6: Update barrel exports (AC: n/a)
  - [ ] 6.1 If `lib/index.ts` exists, export `parseLottoResults` and `ParseError` from it
  - [ ] 6.2 Ensure the parser is importable via `@/lib/paisParser`

- [ ] Task 7: Verify (AC: all)
  - [ ] 7.1 `npx tsc --noEmit` — clean
  - [ ] 7.2 `npx jest lib/paisParser.spec.ts` — all pass
  - [ ] 7.3 Verify parser file has zero Node/Deno/RN imports by checking import statements

## Dev Notes

### CRITICAL: HTML Structure from Pais

Based on the API spike (`pais-api-spike.md`), `showMoreResults.aspx` returns HTML fragments with an `<ol>` containing `<li>` items. Each item contains:
- Draw number (e.g., 3907)
- Date + time (e.g., 17/03/26, 23:10)
- Strong number (1-7)
- 6 winning numbers (1-37)
- Total prizes amount (e.g., "12,325,873 ₪")

The exact CSS classes and HTML structure should be determined from the real fixture files captured in Task 1. The parser must be flexible enough to handle minor structural variations but strict enough to reject fundamentally broken HTML.

### Parser Strategy: Regex vs DOM Parser

**Prefer regex first.** The Pais HTML is server-rendered ASP.NET with predictable structure. Regex keeps the parser at zero dependencies, which is critical for Edge Function importability.

If regex proves too fragile (nested structures, attribute variations), consider these zero-dependency alternatives:
- Simple state-machine parser (hand-rolled, zero deps)
- `DOMParser` — available in Deno runtime but NOT in Node/Jest. Would need a test shim.

The architecture doc specifies: "pure TypeScript with zero Deno dependencies" — this means no Deno-specific APIs either. Stick with regex or a hand-rolled approach.

### Existing Code Context

**`lib/types.ts`** — Already defines `DrawResult`:
```typescript
interface DrawResult {
  drawNumber: number;
  date: string;          // ISO 8601: "2026-03-17"
  time: string;          // "23:10"
  numbers: number[];     // sorted ascending, length 6, range 1-37
  strongNumber: number;  // range 1-7
  totalPrizes: number;   // in shekels
}
```
This matches exactly what the parser needs to produce. No modifications needed.

**`lib/result.ts`** — Already defines `Result<T, E>`, `ok()`, `err()`:
```typescript
type Result<T, E = Error> =
  | { ok: true; data: T }
  | { ok: false; error: E };
```
Import and use `ok()` and `err()` helpers from this module.

### File Locations

| File | Purpose |
|------|---------|
| `lib/paisParser.ts` | Parser implementation (NEW) |
| `lib/paisParser.spec.ts` | Parser tests (NEW) |
| `lib/fixtures/singleDraw.html` | 1-draw HTML fixture (NEW) |
| `lib/fixtures/multiDraw.html` | 10-draw HTML fixture (NEW) |
| `lib/fixtures/malformed.html` | Broken HTML fixture (NEW) |
| `lib/fixtures/emptyResponse.html` | Empty response fixture (NEW) |
| `lib/types.ts` | DrawResult interface (EXISTS — verify, do not modify unless needed) |
| `lib/result.ts` | Result type + ok/err helpers (EXISTS — import from here) |

### Architecture Compliance

- **Result<T, E> pattern (AR14):** Parser returns `Result<DrawResult[], ParseError>` — never throws. Use `ok()` and `err()` helpers from `lib/result.ts`.
- **Pure TypeScript (AR10):** Zero dependencies on Deno, Node built-ins, or React Native. No `fs`, no `fetch`, no `document`. The parser receives a string and returns a Result. Fetching HTML is the caller's responsibility (Edge Function in Story 3.3).
- **Fixture tests (AR20):** Real HTML snapshots for regression detection. When Pais changes their HTML structure, fixture tests break immediately — early warning system.
- **camelCase file naming:** `paisParser.ts`, `paisParser.spec.ts` per architecture conventions.
- **Co-located tests:** `.spec.ts` file next to implementation per project structure pattern.
- **lib/ for shared code:** Parser lives in `lib/` because it's used by both Edge Functions (Story 3.3) and potentially client-side for validation. This follows the architecture: "lib/ is for genuinely shared code (used by 2+ features)."

### Date Parsing Detail

Pais returns dates as `DD/MM/YY` (e.g., `17/03/26` for March 17, 2026). The parser must:
1. Split on `/` to get day, month, 2-digit year
2. Prepend `20` to the year (safe assumption — Lotto draws we care about are all post-2000)
3. Format as `YYYY-MM-DD` (ISO 8601)
4. Example: `17/03/26` -> `2026-03-17`

### Currency Parsing Detail

Pais returns total prizes like `"12,325,873 ₪"` or `"₪ 12,325,873"`. The parser must:
1. Strip all non-numeric characters except digits
2. Parse as integer
3. Example: `"12,325,873 ₪"` -> `12325873`

### Strong Number Historical Note

The strong number range changed from 1-8 to 1-7 at draw 2254 (~May 2011). For this story, the parser validates strongNumber in range 1-7 (current range). Historical draws with strongNumber=8 will be handled in Story 3.4 (Historical Draw Seed) where the architecture recommends only seeding draws >= 2254.

### What This Story Does NOT Do

- Does NOT fetch HTML from Pais.co.il (that's the Edge Function's job in Story 3.3)
- Does NOT store parsed results in Supabase (Story 3.3)
- Does NOT create the `draws` table migration (Story 3.3)
- Does NOT parse Double Lotto / Extra results (`showMoreResultsExtra.aspx`) — deferred to Phase 2 per UX spec scope simplification
- Does NOT parse prize tier breakdowns from `CurrentLotto.aspx` (Story 3.6 or later)
- Does NOT parse jackpot data from `getNextLotteryDate.ashx` (Story 3.5)
- Does NOT implement the DrawScheduleService (Story 3.2)
- Does NOT implement any cron or polling logic

### Previous Story Intelligence (Epic 2 Patterns)

**From Epic 2 stories:**
- `jest.setup.js` exists and mocks Reanimated + worklets — parser tests won't need animation mocks but should still run in the existing Jest setup
- `expo-crypto` provides `randomUUID()` — not relevant for parser but shows import patterns
- `lib/result.ts` is actively used — import `ok` and `err` as named exports
- `lib/types.ts` is actively used — import `DrawResult` as a named export
- Tests use standard Jest patterns with `describe`/`it`/`expect` blocks
- `@/lib/*` path alias is configured and working

**From Story 2.4 (setStore):**
- Supabase snake_case -> camelCase mapping is done at query boundary in hooks, not in domain logic. The parser outputs camelCase `DrawResult` directly — the Edge Function (Story 3.3) will handle any DB column mapping.

**Code patterns to follow:**
- Named exports (not default exports) for functions and types
- `Result<T, E>` for all fallible operations
- Tests co-located with `.spec.ts` extension
- No `try/catch` in domain logic — return Result instead
- `import type` for type-only imports

### Testing Approach

The fixture-based testing strategy is central to this story. Real HTML from Pais is captured and committed as fixtures. Tests parse these fixtures and assert on the output.

**Why fixtures matter:**
- When Pais changes their HTML structure, the fixture tests pass but real fetches fail. This is expected — the fixture tests guarantee the parser works for known structures. The Edge Function (Story 3.3) will have integration tests that catch structural changes.
- Fixtures serve as documentation of the expected HTML format.
- New fixtures can be added over time as Pais HTML evolves.

**Fixture capture approach:**
```bash
# Capture single draw
curl -s "https://www.pais.co.il/lotto/showMoreResults.aspx?fromIndex=0&amount=1" > lib/fixtures/singleDraw.html

# Capture 10 draws
curl -s "https://www.pais.co.il/lotto/showMoreResults.aspx?fromIndex=0&amount=10" > lib/fixtures/multiDraw.html
```

The malformed and empty fixtures are hand-crafted to test error paths.

### References

- [Source: epics.md#Story 3.1] — Full acceptance criteria
- [Source: prd.md#FR23, FR24, FR25] — Fetch results, validate data, store historical
- [Source: prd.md#NFR13, NFR18] — Graceful degradation, structural tolerance
- [Source: architecture.md#AR10] — Pais HTML parser in lib/paisParser.ts, pure TS, zero Deno deps, Result<DrawResult, ParseError>
- [Source: architecture.md#AR14] — Result<T, E> pattern for fallible operations
- [Source: architecture.md#AR20] — Pais parser fixture tests with real HTML snapshots
- [Source: architecture.md#Data Contract — DrawResult] — Normalized draw result interface
- [Source: architecture.md#Test Co-location] — Parser fixtures in lib/fixtures/
- [Source: pais-api-spike.md#Draw Results (HTML)] — Endpoint details, HTML structure, parameters
- [Source: pais-api-spike.md#Strong Number Historical Change] — 1-8 to 1-7 at draw 2254
- [Source: lib/types.ts] — Existing DrawResult interface
- [Source: lib/result.ts] — Existing Result<T, E> type with ok/err helpers

## Dev Agent Record

### Agent Model Used

### Debug Log References

### Completion Notes List

### File List
