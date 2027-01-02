import { readFileSync } from 'fs';
import { join } from 'path';
import archive from '@/lib/fixtures/archiveDraws.json';
import { computeAllRangeStats } from '@/lib/analyticsCompute';

type Row = [number, string, number[], number, number];
const rows = archive as Row[];
const root = join(__dirname, '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');

const NOW = new Date('2026-12-30T10:00:00Z');
const toInput = (r: Row) => ({ drawNumber: r[0], date: r[1], numbers: r[2] });

describe('draw format rules on the full archive (draws 1035-3999)', () => {
  it('has 2,536 draws with max_number = 37 as of draw 3999, starting at draw 1464', () => {
    const current = rows.filter((r) => r[4] === 37);
    expect(rows[0][0]).toBe(3999);
    expect(current).toHaveLength(2536);
    expect(Math.min(...current.map((r) => r[0]))).toBe(1464);
    expect(rows.filter((r) => r[0] < 1464).every((r) => r[4] !== 37)).toBe(true);
  });

  it('all_time over the max_number = 37 draws counts 2,536 draws, number 19 = 398', () => {
    const stats = computeAllRangeStats(rows.filter((r) => r[4] === 37).map(toInput), 'all_time', NOW);
    expect(stats.frequency.totalDraws).toBe(2536);
    expect(stats.frequency.frequencies[19]).toBe(398);
  });

  it('pre-37-format draws would change all_time, so excluding them matters', () => {
    const all = computeAllRangeStats(rows.map(toInput), 'all_time', NOW);
    expect(all.frequency.totalDraws).toBe(2965);
    expect(all.frequency.totalDraws).not.toBe(2536);
  });

  it('every analytics and results query of draws filters max_number = LOTTO_MAX', () => {
    // The value is pinned by the fixture assertions above and by the migration gate in
    // scripts/ci/lottoMaxMatchesMigrations.spec.ts (#316); this checks that the queries
    // filter on the constant rather than on a literal of their own.
    const filter = /\.eq\(\s*'max_number',\s*LOTTO_MAX\s*\)/g;
    expect(read('supabase/functions/_shared/runPrecomputeAnalytics.ts')).toMatch(filter);
    // Both draws queries live in one file now (#57), so a single "matches somewhere"
    // check would pass with the filter deleted from either one. Count them.
    const repository = read('features/results/drawsRepository.ts');
    expect(repository.match(filter)).toHaveLength(2);
  });

  it('strong numbers above 7 only occur before draw 2254, so strong-number logic must start at 2254', () => {
    const old = rows.filter((r) => r[3] > 7);
    expect(old.length).toBeGreaterThan(0);
    expect(Math.max(...old.map((r) => r[0]))).toBeLessThan(2254);
    const since = rows.filter((r) => r[0] >= 2254);
    expect(since.every((r) => r[3] >= 1 && r[3] <= 7)).toBe(true);
  });

  it('the historical seed only stores draws >= 2254', () => {
    expect(read('supabase/functions/seedHistoricalDraws/index.ts')).toMatch(/MIN_DRAW_NUMBER = 2254/);
  });
});
