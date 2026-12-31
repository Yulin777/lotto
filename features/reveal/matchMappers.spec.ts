import { mapMatch, type MatchFields } from './matchMappers';

const row: MatchFields = {
  id: 'match-1',
  set_id: 'set-1',
  draw_number: 2468,
  matched_numbers: [3, 11],
  strong_matched: true,
  best_match_count: 2,
  best_combination: [3, 11, 19, 24, 30, 37],
  percentile: 72.5,
  revealed: true,
  created_at: '2026-12-31T21:00:00Z',
};

describe('mapMatch (#57)', () => {
  it('maps a full row to the UI shape', () => {
    expect(mapMatch(row)).toEqual({
      id: 'match-1',
      setId: 'set-1',
      drawNumber: 2468,
      matchedNumbers: [3, 11],
      strongMatched: true,
      bestMatchCount: 2,
      bestCombination: [3, 11, 19, 24, 30, 37],
      percentile: 72.5,
      revealed: true,
      createdAt: '2026-12-31T21:00:00Z',
    });
  });

  it('keeps a null best combination null instead of an empty array', () => {
    expect(mapMatch({ ...row, best_combination: null }).bestCombination).toBeNull();
  });

  it('survives a row that does not match the type at runtime', () => {
    const garbage = {
      id: null,
      set_id: undefined,
      draw_number: null,
      matched_numbers: {},
      strong_matched: null,
      best_match_count: null,
      best_combination: 'x',
      percentile: null,
      revealed: null,
      created_at: null,
    } as unknown as MatchFields;

    expect(mapMatch(garbage)).toEqual({
      id: '',
      setId: '',
      drawNumber: 0,
      matchedNumbers: [],
      strongMatched: false,
      bestMatchCount: 0,
      bestCombination: null,
      percentile: 0,
      revealed: false,
      createdAt: '',
    });
  });
});
