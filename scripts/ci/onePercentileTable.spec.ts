import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (...parts: string[]) => readFileSync(join(__dirname, '..', '..', ...parts), 'utf8');

const lookup = read('features', 'reveal', 'percentileLookup.ts');
const computeMatches = read('supabase', 'functions', 'computeMatches', 'index.ts');

// One table, two call sites: this pins that neither site declares its own (#87).
describe('one percentile table (#87)', () => {
  it('the reveal text reads the shared table', () => {
    expect(lookup).toContain("from '@/lib/percentile'");
    expect(lookup).not.toMatch(/'4s':/);
    expect(lookup).not.toMatch(/'0s':/);
  });

  it('computeMatches writes the stored column from the shared table', () => {
    expect(computeMatches).toContain("from '../../../lib/percentile.ts'");
    expect(computeMatches).toContain('percentileValue(');
    expect(computeMatches).not.toMatch(/'4s':/);
    expect(computeMatches).not.toMatch(/PERCENTILES/);
  });
});
