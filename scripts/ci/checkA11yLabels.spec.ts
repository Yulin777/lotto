/* eslint-disable @typescript-eslint/no-require-imports -- the module under test is CommonJS (.cjs), so it is required rather than imported */
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { findUnlabelled } = require('./checkA11yLabels.cjs');

/** Run the guard over one source string and return what it reports. */
function scan(source: string) {
  const dir = mkdtempSync(join(tmpdir(), 'a11y-'));
  const file = join(dir, 'screen.tsx');
  writeFileSync(file, source);
  return findUnlabelled([file], dir);
}

describe('accessibility label guard (#92)', () => {
  it('reports a Pressable with nothing for a screen reader', () => {
    expect(scan('export const A = () => <Pressable onPress={go}><Text>Go</Text></Pressable>;')).toEqual([
      { file: 'screen.tsx', line: 1, tag: 'Pressable' },
    ]);
  });

  it('accepts a label, an aria-label, and a decorative marker', () => {
    expect(scan('<Pressable accessibilityLabel="Go" onPress={go} />')).toEqual([]);
    expect(scan('<ThemedPressable aria-label="Go" onPress={go} />')).toEqual([]);
    expect(scan('<Pressable accessible={false} onPress={dismiss} />')).toEqual([]);
    expect(scan('<Pressable aria-hidden onPress={dismiss} />')).toEqual([]);
  });

  it('reads the whole opening tag, so a label on its own line counts', () => {
    const source = ['<Pressable', '  onPress={go}', '  accessibilityLabel={t(\'go\')}', '>'].join('\n');
    expect(scan(source)).toEqual([]);
  });

  it.each([
    ['an empty label', '<Pressable accessibilityLabel="" onPress={go} />'],
    ['an undefined label', '<Pressable accessibilityLabel={undefined} onPress={go} />'],
    ['a null label', '<Pressable accessibilityLabel={null} onPress={go} />'],
    ['aria-hidden set to false', '<Pressable aria-hidden={false} onPress={go} />'],
    ['the default importantForAccessibility', '<Pressable importantForAccessibility="auto" onPress={go} />'],
    ['the marker inside a comment', '<Pressable onPress={go} /* accessibilityLabel */ />'],
    ['the marker inside another prop', '<Pressable onPress={go} testID="accessibilityLabel" />'],
  ])('still reports a control whose only marker is %s', (_name, source) => {
    // Each of these passed the substring guard this replaces (#92 review).
    expect(scan(source)).toEqual([{ file: 'screen.tsx', line: 1, tag: 'Pressable' }]);
  });

  it('accepts the hiding forms of the decorative markers', () => {
    expect(scan('<Pressable aria-hidden={true} onPress={dismiss} />')).toEqual([]);
    expect(scan('<Pressable importantForAccessibility="no-hide-descendants" onPress={dismiss} />')).toEqual([]);
    expect(scan('<Pressable aria-label={t(\'close\')} onPress={dismiss} />')).toEqual([]);
  });

  it('does not mistake a child component for the element itself', () => {
    expect(scan('<View><Pressable accessibilityLabel="Go" /></View>')).toEqual([]);
  });

  it('reports every unlabelled control, with its line', () => {
    const source = ['<View>', '  <Pressable onPress={a} />', '  <Switch onValueChange={b} />', '</View>'].join('\n');
    expect(scan(source).map((f: { line: number }) => f.line)).toEqual([2, 3]);
  });
});
