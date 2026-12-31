import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (path: string) => readFileSync(join(__dirname, '..', '..', path), 'utf8');

// The gesture handlers read these refs, so writing them during render is what
// made the values stale or dropped (#97). They are assigned in effects now, and
// this pins that because the timing itself is not reachable in a unit test.
describe('refs that handlers read are written in effects, not during render (#97)', () => {
  it('WebPullToRefresh updates its handler ref in an effect', () => {
    const src = read('features/results/components/webPullToRefresh.tsx');
    expect(src).toMatch(/useEffect\(\(\) => \{\s*stateRef\.current = \{ onRefresh, refreshing \};\s*\}, \[onRefresh, refreshing\]\);/);
    expect(src).not.toMatch(/^\s{2}stateRef\.current = \{ onRefresh, refreshing \};$/m);
  });

  it('FilterSlider keeps its latest-value refs out of the render body', () => {
    const src = read('features/sets/components/filterSlider.tsx');
    const renderBodyWrite = /^\s{2}(valuesRef|onChangeRef|configRef)\.current = /m;
    expect(src).not.toMatch(renderBodyWrite);
  });

  it('useDrawDayState assigns its latest refs in effects', () => {
    const src = read('features/drawDay/useDrawDayState.ts');
    expect(src).not.toMatch(/^\s{2}(latest|previous)Ref\.current = /m);
  });
});
