import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (path: string) => readFileSync(join(__dirname, '..', '..', path), 'utf8');

// The gesture handlers read these refs, so writing them during render is what
// made the values stale or dropped (#97). They are assigned in effects now, and
// this pins that because the timing itself is not reachable in a unit test.
//
// Each check is positive as well as negative: the ref has to exist and it has to
// be written from inside an effect. A negative-only assertion passed for names
// that had been renamed away, which is how this file went vacuous (#97 review).
describe('refs that handlers read are written in effects, not during render (#97)', () => {
  it('WebPullToRefresh updates its handler ref in an effect', () => {
    const src = read('features/results/components/webPullToRefresh.tsx');
    expect(src).toMatch(/const stateRef = useRef\(/);
    expect(src).toMatch(/useEffect\(\(\) => \{\s*stateRef\.current = \{ onRefresh, refreshing \};\s*\}, \[onRefresh, refreshing\]\);/);
    expect(src).not.toMatch(/^\s{2}stateRef\.current = /m);
  });

  it('the slider keeps its latest-value ref out of the render body', () => {
    // The slider split (#102) moved the gesture core into customSlider.tsx
    // and DS-8 (#216) adopted it into the design system as SliderTrack, so
    // the guard follows the code rather than a filename (#97 review).
    const src = read('design-system/primitives/SliderTrack.tsx');
    // The one ref the component still needs, written from an effect.
    expect(src).toMatch(/const onValueChangeRef = React\.useRef\(onValueChange\)/);
    expect(src).toMatch(/React\.useEffect\(\(\) => \{\s*onValueChangeRef\.current = onValueChange;/);
    expect(src).not.toMatch(/^\s{2}(valuesRef|onValueChangeRef|configRef)\.current = /m);
    // The other two refs the old guard named are gone for good.
    expect(src).not.toMatch(/valuesRef|configRef/);
  });

  it('useDrawDayState needs no refs at all, and the guard notices if one comes back', () => {
    const src = read('features/drawDay/useDrawDayState.ts');
    // Deriving the state in render removed the refs entirely, so the check is
    // that none reappears rather than that specific names are written safely.
    expect(src).not.toMatch(/useRef\(/);
    expect(src).not.toMatch(/Ref\.current/);
  });
});
