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

  it('does not mistake a child component for the element itself', () => {
    expect(scan('<View><Pressable accessibilityLabel="Go" /></View>')).toEqual([]);
  });

  it('reports every unlabelled control, with its line', () => {
    const source = ['<View>', '  <Pressable onPress={a} />', '  <Switch onValueChange={b} />', '</View>'].join('\n');
    expect(scan(source).map((f: { line: number }) => f.line)).toEqual([2, 3]);
  });
});
