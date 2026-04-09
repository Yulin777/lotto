# Story 4.1: Match Engine & Percentile Lookup

Status: done

## Story

As a developer,
I want a match computation engine that compares sets against draw results,
So that match data is precomputed and ready for the reveal experience.

## Acceptance Criteria

1. **AC1:** `lib/matchEngine.ts` computes: `matchedNumbers` (number[]), `strongMatched` (boolean), `bestMatchCount` (number) given a saved set and a draw result
2. **AC2:** Standard 6-number sets: direct comparison of set numbers vs draw numbers
3. **AC3:** Systematic sets (8/10/12): evaluates all C(N,6) combinations, finds best match, stores `bestCombination` (number[6], lexicographically first on ties)
4. **AC4:** Returns `Result<MatchResult, Error>` — never throws
5. **AC5:** `MatchResult` type defined in `lib/types.ts`
6. **AC6:** `features/reveal/percentileLookup.ts` provides static hypergeometric distribution table mapping match count (0-6, with/without strong) to percentile string (hardcoded, zero computation)
7. **AC7:** Percentile text format: `"3/6 - Better than 78% of combinations"`; for systematic: `"4/6 - Best of 924 combinations - Better than 99.9%"`
8. **AC8:** `matchEngine.spec.ts` verifies: 0/6 through 6/6 matches, strong match/miss, systematic best combination, lexicographic tie-breaking, empty set edge case, all-match case, strong-only match (0 regular + strong), systematic 12-number tie, Result type returned
9. **AC9:** `percentileLookup.spec.ts` verifies: all match counts return valid percentiles
10. **AC10:** Match engine is pure TypeScript with zero Deno/Node dependencies (importable by Edge Functions)

## Tasks / Subtasks

- [ ] Task 1: Define MatchResult type (AC: #5)
  - [ ] 1.1 Add `MatchResult` interface to `lib/types.ts`
  - [ ] 1.2 Fields: `matchedNumbers: number[]`, `strongMatched: boolean`, `bestMatchCount: number`, `bestCombination: number[] | null`

- [ ] Task 2: Implement match engine (AC: #1, #2, #3, #4, #10)
  - [ ] 2.1 Create `lib/matchEngine.ts`
  - [ ] 2.2 Implement `computeMatch(set: { numbers: number[]; strongNumber: number; setSize: 6 | 8 | 10 | 12 }, draw: DrawResult): Result<MatchResult, Error>`
  - [ ] 2.3 Standard path (setSize === 6): intersect `set.numbers` with `draw.numbers`, compare strong numbers
  - [ ] 2.4 Systematic path (setSize > 6): generate all C(N,6) combinations, compute match for each, pick best by match count then lexicographic order
  - [ ] 2.5 Helper: `combinations(arr: number[], k: number): number[][]` — generates all k-element subsets
  - [ ] 2.6 Input validation: return `err()` for empty numbers, invalid set size, etc.
  - [ ] 2.7 Ensure zero imports from Deno/Node/React — pure TS only

- [ ] Task 3: Implement percentile lookup (AC: #6, #7)
  - [ ] 3.1 Create `features/reveal/percentileLookup.ts`
  - [ ] 3.2 Define static percentile table: `Record<string, number>` mapping `"0"` through `"6"` and `"0s"` through `"6s"` (s = with strong) to percentile values
  - [ ] 3.3 Export `getPercentileText(matchCount: number, strongMatched: boolean, totalCombinations?: number): string`
  - [ ] 3.4 Standard format: `"3/6 - Better than 78% of combinations"`
  - [ ] 3.5 Systematic format (when totalCombinations provided): `"4/6 - Best of 924 combinations - Better than 99.9%"`

- [ ] Task 4: Write matchEngine tests (AC: #8)
  - [ ] 4.1 Create `lib/matchEngine.spec.ts`
  - [ ] 4.2 Test 0/6 through 6/6 match counts
  - [ ] 4.3 Test strong number match and miss
  - [ ] 4.4 Test strong-only match (0 regular + strong)
  - [ ] 4.5 Test systematic set (8 numbers) best combination
  - [ ] 4.6 Test systematic set (12 numbers) with tie-breaking
  - [ ] 4.7 Test lexicographic tie-breaking (multiple combos with same match count)
  - [ ] 4.8 Test empty set returns error Result
  - [ ] 4.9 Test all-match case (6/6 + strong)
  - [ ] 4.10 Test Result type shape (ok: true/false)

- [ ] Task 5: Write percentileLookup tests (AC: #9)
  - [ ] 5.1 Create `features/reveal/percentileLookup.spec.ts`
  - [ ] 5.2 Test all match counts (0-6) without strong return valid strings
  - [ ] 5.3 Test all match counts (0-6) with strong return valid strings
  - [ ] 5.4 Test systematic format with totalCombinations param

- [ ] Task 6: Verify (AC: all)
  - [ ] 6.1 `npx tsc --noEmit` — clean
  - [ ] 6.2 `npx jest` — all tests pass
  - [ ] 6.3 Verify no regressions

## Dev Notes

### Match Engine — Core Algorithm

```typescript
import { ok, err, type Result } from './result';
import type { DrawResult, MatchResult } from './types';

interface SetInput {
  numbers: number[];
  strongNumber: number;
  setSize: 6 | 8 | 10 | 12;
}

export function computeMatch(set: SetInput, draw: DrawResult): Result<MatchResult, Error> {
  // Validate inputs
  if (!set.numbers.length) return err(new Error('Set has no numbers'));

  if (set.setSize === 6) {
    // Direct comparison
    const matched = set.numbers.filter(n => draw.numbers.includes(n));
    return ok({
      matchedNumbers: matched.sort((a, b) => a - b),
      strongMatched: set.strongNumber === draw.strongNumber,
      bestMatchCount: matched.length,
      bestCombination: null,
    });
  }

  // Systematic: evaluate all C(N,6) combinations
  const combos = combinations(set.numbers.sort((a, b) => a - b), 6);
  // ... find best
}
```

### Combinations Generator

Use iterative approach — no recursion needed for these sizes (max C(12,6) = 924):

```typescript
function combinations(arr: number[], k: number): number[][] {
  const result: number[][] = [];
  const combo: number[] = new Array(k);

  function generate(start: number, depth: number) {
    if (depth === k) {
      result.push([...combo]);
      return;
    }
    for (let i = start; i <= arr.length - (k - depth); i++) {
      combo[depth] = arr[i];
      generate(i + 1, depth + 1);
    }
  }

  generate(0, 0);
  return result;
}
```

Input array MUST be sorted ascending before generating — this guarantees combinations come out in lexicographic order, so the first combination with the best match count is automatically the lexicographically smallest.

### Tie-Breaking for Systematic Sets

When multiple combinations have the same best match count, select the **first** one encountered. Since `combinations()` generates in lexicographic order (because input is pre-sorted), the first match is automatically the lexicographically smallest — no separate sort needed.

### Percentile Table — Hypergeometric Distribution

These are the probabilities of matching exactly N numbers out of 6 from 37 (plus 1 strong from 7). Hardcoded as "better than X%" values:

| Match | Without Strong | With Strong |
|-------|---------------|-------------|
| 0/6 | 0% | 14% |
| 1/6 | 43% | 50% |
| 2/6 | 82% | 86% |
| 3/6 | 97% | 98% |
| 4/6 | 99.8% | 99.9% |
| 5/6 | 99.99% | 99.999% |
| 6/6 | 99.9999% | Jackpot! |

These are approximate cumulative percentiles. The "Jackpot!" string replaces the percentile for 6+Strong.

### Result Type Pattern

Follow the established pattern from `lib/result.ts`:
```typescript
import { ok, err, type Result } from './result';
// Returns ok({ ... }) or err(new Error('...'))
```

### MatchResult Type to Add to types.ts

```typescript
export interface MatchResult {
  matchedNumbers: number[];    // sorted ascending
  strongMatched: boolean;
  bestMatchCount: number;      // 0-6
  bestCombination: number[] | null;  // null for standard (6), number[6] for systematic
}
```

### Testing — Fixtures

Create test cases as inline constants (no fixture files needed — inputs are small):

```typescript
const draw: DrawResult = {
  drawNumber: 3907,
  date: '2026-03-17',
  time: '23:10',
  numbers: [3, 7, 15, 22, 29, 34],
  strongNumber: 5,
  totalPrizes: 12000000,
};

// 3/6 match + strong
const set3match = { numbers: [3, 7, 15, 1, 2, 4], strongNumber: 5, setSize: 6 as const };

// 0/6 match
const set0match = { numbers: [1, 2, 4, 8, 11, 36], strongNumber: 1, setSize: 6 as const };
```

### Existing Code Context

- **`lib/result.ts`** — `Result<T, E>`, `ok()`, `err()` functions
- **`lib/types.ts`** — `DrawResult`, `LottoSet` interfaces (add `MatchResult` here)
- **`lib/paisParser.ts`** — Reference for pure TS + Result pattern in lib/
- **`lib/paisParser.spec.ts`** — Reference for comprehensive test patterns

### File Locations

| File | Purpose |
|------|---------|
| `lib/matchEngine.ts` | Match computation (NEW) |
| `lib/matchEngine.spec.ts` | Match engine tests (NEW) |
| `features/reveal/percentileLookup.ts` | Static percentile table (NEW) |
| `features/reveal/percentileLookup.spec.ts` | Percentile tests (NEW) |
| `lib/types.ts` | Add MatchResult type (MODIFY) |

### What This Story Does NOT Do

- Does NOT implement the computeMatches Edge Function (Story 4.2)
- Does NOT implement pre-reveal shimmer UI (Story 4.3)
- Does NOT implement the match reveal animation (Story 4.4)
- Does NOT create the matches database table (Story 4.2)
- Does NOT implement any React components or hooks

### References

- [Source: epics.md#Story 4.1] — Full acceptance criteria
- [Source: prd.md#FR32-FR36] — Match reveal requirements
- [Source: architecture.md#Match Engine] — Pure TS, Edge Function importable
- [Source: ux-design-specification.md#Match Reveal] — Percentile display format
- [Source: lib/result.ts] — Result type pattern
- [Source: lib/paisParser.ts] — Pure TS lib pattern reference

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6

### Debug Log References

### Completion Notes List

### File List
