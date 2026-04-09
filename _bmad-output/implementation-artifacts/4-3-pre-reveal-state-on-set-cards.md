# Story 4.3: Pre-Reveal State on Set Cards

Status: done

## Story

As a user,
I want to see which of my sets have unrevealed match results,
So that I can tap to reveal them one by one.

## Acceptance Criteria

1. **AC1:** `features/reveal/useMatches.ts` TanStack Query hook fetches matches for a set with query key `['matches', setId]`
2. **AC2:** Sets with unrevealed matches (`revealed=false`) show pre-reveal state on My Sets screen
3. **AC3:** Pre-reveal card: numbers replaced with "?" in grey circles, "Tap to reveal" text
4. **AC4:** Shimmer animation: horizontal gradient sweep via Reanimated `withRepeat` + `withTiming`, ~1.5s per sweep
5. **AC5:** If Reduce Motion enabled: static grey card with "?" and "Tap to reveal" (no shimmer)
6. **AC6:** Sets without pending matches display normally
7. **AC7:** Tapping pre-reveal card triggers callback (actual reveal animation is Story 4.4)
8. **AC8:** Tests verify: pre-reveal state renders correctly, normal state renders correctly, tap callback fires

## Tasks / Subtasks

- [ ] Task 1: Create useMatches hook (AC: #1)
  - [ ] 1.1 Create `features/reveal/useMatches.ts`
  - [ ] 1.2 Fetch from `matches` table where `set_id = setId` and `revealed = false`, ordered by draw_number DESC, limit 1
  - [ ] 1.3 Query key `['matches', setId]`, staleTime from `getStaleTime()`
  - [ ] 1.4 Map snake_case → camelCase at boundary
  - [ ] 1.5 Return `{ pendingMatch: Match | null, isLoading, refetch }`

- [ ] Task 2: Define Match type (AC: #1)
  - [ ] 2.1 Add `Match` interface to `lib/types.ts` (DB row mapped to camelCase)
  - [ ] 2.2 Fields: `id`, `setId`, `drawNumber`, `matchedNumbers`, `strongMatched`, `bestMatchCount`, `bestCombination`, `percentile`, `revealed`, `createdAt`

- [ ] Task 3: Create PreRevealCard component (AC: #3, #4, #5)
  - [ ] 3.1 Create `features/reveal/components/preRevealCard.tsx`
  - [ ] 3.2 Same layout as SetCard but numbers replaced with "?" in grey circles
  - [ ] 3.3 "Tap to reveal" text below numbers
  - [ ] 3.4 Shimmer overlay: Animated.View with horizontal translateX animation using `withRepeat(withTiming(...))`
  - [ ] 3.5 Reduce motion: static card, no shimmer

- [ ] Task 4: Integrate into SetCard (AC: #2, #6, #7)
  - [ ] 4.1 Add `pendingMatch` prop to SetCard
  - [ ] 4.2 Add `onReveal` callback prop
  - [ ] 4.3 When `pendingMatch` exists, render PreRevealCard instead of normal content
  - [ ] 4.4 Tap on pre-reveal card calls `onReveal(set.id, pendingMatch)`

- [ ] Task 5: Wire useMatches into MySetsScreen (AC: #2)
  - [ ] 5.1 Create wrapper component or inline hook usage to fetch matches per set
  - [ ] 5.2 Pass `pendingMatch` to each SetCard

- [ ] Task 6: Write tests (AC: #8)
  - [ ] 6.1 Create `features/reveal/components/preRevealCard.spec.tsx`
  - [ ] 6.2 Test: renders "?" placeholders and "Tap to reveal" text
  - [ ] 6.3 Test: tap fires onReveal callback
  - [ ] 6.4 Verify existing setCard tests still pass

- [ ] Task 7: Verify (AC: all)
  - [ ] 7.1 `npx tsc --noEmit` — clean
  - [ ] 7.2 `npx jest` — all tests pass

## Dev Notes

### Match Type (add to lib/types.ts)

```typescript
export interface Match {
  id: string;
  setId: string;
  drawNumber: number;
  matchedNumbers: number[];
  strongMatched: boolean;
  bestMatchCount: number;
  bestCombination: number[] | null;
  percentile: number;
  revealed: boolean;
  createdAt: string;
}
```

### useMatches Hook Pattern

Follow `features/results/useDraws.ts` pattern:

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { getStaleTime } from '@/lib/drawSchedule';
import type { Match } from '@/lib/types';

function mapMatch(row: Record<string, unknown>): Match {
  return {
    id: row.id as string,
    setId: row.set_id as string,
    drawNumber: row.draw_number as number,
    matchedNumbers: Array.isArray(row.matched_numbers) ? row.matched_numbers : [],
    strongMatched: (row.strong_matched as boolean) ?? false,
    bestMatchCount: (row.best_match_count as number) ?? 0,
    bestCombination: Array.isArray(row.best_combination) ? row.best_combination : null,
    percentile: (row.percentile as number) ?? 0,
    revealed: (row.revealed as boolean) ?? false,
    createdAt: (row.created_at as string) ?? '',
  };
}

export function useMatches(setId: string) {
  const query = useQuery({
    queryKey: ['matches', setId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('matches')
        .select('*')
        .eq('set_id', setId)
        .eq('revealed', false)
        .order('draw_number', { ascending: false })
        .limit(1);
      if (error) throw error;
      return (data ?? []).map(mapMatch);
    },
    staleTime: getStaleTime(),
    enabled: !!setId,
  });

  const matches = query.data ?? [];
  return {
    pendingMatch: matches.length > 0 ? matches[0] : null,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
}
```

### PreRevealCard Component

Same card shell as SetCard (accent stripe, header) but body shows grey "?" circles:

```typescript
// Grey circles with "?" instead of numbers
{Array.from({ length: set.numbers.length }, (_, i) => (
  <View key={i} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#9CA3AF', ... }}>
    <Text style={{ fontFamily: 'Courier', fontWeight: '600', fontSize: 12, color: '#FFFFFF' }}>?</Text>
  </View>
))}
// Strong number circle also grey with "?"
<View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#9CA3AF', ... }}>
  <Text>?</Text>
</View>
```

### Shimmer Animation

Use Reanimated `translateX` on an overlay gradient. Since React Native doesn't have CSS gradients natively, use a semi-transparent white overlay that moves:

```typescript
const shimmerX = useSharedValue(-width);

useEffect(() => {
  if (!reduceMotion) {
    shimmerX.value = withRepeat(
      withTiming(width, { duration: 1500 }),
      -1,
      false,  // don't reverse — always left to right
    );
  }
  return () => { shimmerX.value = -width; };
}, [reduceMotion]);

const shimmerStyle = useAnimatedStyle(() => ({
  transform: [{ translateX: shimmerX.value }],
}));

// Render as overlay inside card:
<Animated.View style={[shimmerStyle, { position: 'absolute', width: 60, height: '100%', backgroundColor: 'rgba(255,255,255,0.1)' }]} />
```

### MySetsScreen Integration

For each set, fetch pending match via `useMatches(set.id)`. Since we can't call hooks in a loop, use a wrapper component:

```typescript
function SetCardWithMatch({ set, onTogglePin, onDelete, onReveal }: Props) {
  const { pendingMatch } = useMatches(set.id);
  return (
    <SetCard
      set={set}
      pendingMatch={pendingMatch}
      onTogglePin={onTogglePin}
      onDelete={onDelete}
      onReveal={onReveal}
    />
  );
}
```

### Existing Code Context

- **`features/sets/components/setCard.tsx`** — Current card, add pre-reveal state. Uses NativeWind classes.
- **`features/sets/mySetsScreen.tsx`** — FlashList of sets. Wrap items with match hook.
- **`features/results/useDraws.ts`** — Hook pattern reference.
- **`features/results/components/pulsingPlaceholder.tsx`** — Reanimated + useReducedMotion animation pattern.
- **`lib/types.ts`** — Add `Match` type here.
- **`@/lib/supabase`** — Client for queries (user context, RLS applies).

### File Locations

| File | Purpose |
|------|---------|
| `features/reveal/useMatches.ts` | Match data hook (NEW) |
| `features/reveal/components/preRevealCard.tsx` | Pre-reveal card variant (NEW) |
| `features/reveal/components/preRevealCard.spec.tsx` | Tests (NEW) |
| `lib/types.ts` | Add Match type (MODIFY) |
| `features/sets/components/setCard.tsx` | Add pendingMatch/onReveal props (MODIFY) |
| `features/sets/mySetsScreen.tsx` | Wire useMatches (MODIFY) |

### What This Story Does NOT Do

- Does NOT implement the actual match reveal animation (Story 4.4)
- Does NOT implement post-reveal state display (Story 4.5)
- Does NOT mark matches as revealed (Story 4.4)
- Does NOT implement haptic feedback during reveal (Story 4.4)

### References

- [Source: epics.md#Story 4.3] — Acceptance criteria
- [Source: prd.md#FR32] — Pre-reveal state requirement
- [Source: ux-design-specification.md#Match Reveal] — Shimmer animation, reduce motion, "Tap to reveal"
- [Source: features/sets/components/setCard.tsx] — Current card component
- [Source: features/results/components/pulsingPlaceholder.tsx] — Reanimated animation pattern
- [Source: features/results/useDraws.ts] — TanStack Query hook pattern

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6

### Debug Log References

### Completion Notes List

### File List
