import { mapDraw, type DrawFields } from './drawMappers';

const row: DrawFields = {
  draw_number: 2468,
  date: '2026-12-31',
  time: '23:10',
  numbers: [3, 11, 19, 24, 30, 37],
  strong_number: 5,
  total_prizes: 1200000,
};

describe('mapDraw (#57)', () => {
  it('maps a full row to the UI shape', () => {
    expect(mapDraw(row)).toEqual({
      drawNumber: 2468,
      date: '2026-12-31',
      time: '23:10',
      numbers: [3, 11, 19, 24, 30, 37],
      strongNumber: 5,
      totalPrizes: 1200000,
    });
  });

  it('turns the nullable columns into empty strings and zeros', () => {
    expect(mapDraw({ ...row, time: null, total_prizes: null })).toMatchObject({
      time: '',
      totalPrizes: 0,
    });
  });

  it('survives a row that does not match the type at runtime', () => {
    const garbage = {
      draw_number: null,
      date: undefined,
      time: null,
      numbers: 'not-an-array',
      strong_number: null,
      total_prizes: null,
    } as unknown as DrawFields;

    expect(mapDraw(garbage)).toEqual({
      drawNumber: 0,
      date: '',
      time: '',
      numbers: [],
      strongNumber: 0,
      totalPrizes: 0,
    });
  });
});
