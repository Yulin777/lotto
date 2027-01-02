/* eslint-disable @typescript-eslint/no-require-imports -- the module under test is CommonJS (.cjs), so it is required rather than imported */
/**
 * Positive controls for the hand-rolled primary button gate (#322, finding 6):
 * every shape the gate claims to catch is proven against a source string that
 * must fail, the shapes it deliberately leaves alone are proven not to report,
 * and the real tree must stay inside the baseline. A guard that cannot fail is
 * not a guard.
 */
const {
  findCopies,
  countByFile,
  baselineCounts,
  entriesWithoutIssue,
  compareToBaseline,
  scanTree,
} = require('./checkButtonCopies.cjs');
const baseline = require('./buttonCopyBaseline.json');

/** A pressable with an inline primary fill, in the form the two copies had. */
const copy = (tag: string) => `export const A = () => (
  <${tag}
    onPress={() => go()}
    style={{
      backgroundColor: colors.primary,
      paddingHorizontal: 24,
      borderRadius: 12,
    }}
  >
    <Text>Go</Text>
  </${tag}>
);
`;

describe('checkButtonCopies', () => {
  it('reports a pressable that fills itself with the theme primary', () => {
    expect(findCopies('app/x.tsx', copy('ThemedPressable'))).toEqual([
      { path: 'app/x.tsx', line: 2, tag: 'ThemedPressable' },
    ]);
    // Every pressable spelling, not just the wrapper this app happens to use.
    for (const tag of ['Pressable', 'TouchableOpacity', 'TouchableHighlight', 'TouchableWithoutFeedback']) {
      expect(findCopies('app/x.tsx', copy(tag))).toHaveLength(1);
    }
  });

  it('reports the fill in an array entry, a ternary branch and a theme path', () => {
    const shapes = [
      `const A = () => <Pressable style={[styles.btn, { backgroundColor: colors.primary }]} />;`,
      `const A = () => <Pressable style={[styles.btn, on ? { backgroundColor: colors.primary } : null]} />;`,
      `const A = () => <Pressable style={{ backgroundColor: theme.colors.primary }} />;`,
      `const A = () => <Pressable style={({ pressed }) => [{ backgroundColor: colors.primary }, pressed && styles.p]} />;`,
    ];
    for (const source of shapes) expect(findCopies('app/x.tsx', source)).toHaveLength(1);
  });

  it('leaves the design system button, other fills and StyleSheet references alone', () => {
    const allowed = [
      // The fix itself: the DS Button owns the fill.
      `const A = () => <Button variant="primary" onPress={go}>Go</Button>;`,
      // A filled surface is the inline-style budget's business, not a button copy.
      `const A = () => <View style={{ backgroundColor: colors.primary }} />;`,
      // Not the primary fill: a different token.
      `const A = () => <Pressable style={{ backgroundColor: colors.primarySubtle }} />;`,
      `const A = () => <Pressable style={{ backgroundColor: colors.surface }} />;`,
      // A real StyleSheet reference: the gate cannot resolve it, and does not guess.
      `const A = () => <Pressable style={styles.primaryButton} />;`,
      // A string that names the token is not a fill.
      `const A = () => <Pressable style={{ backgroundColor: "colors.primary" }} />;`,
      // Described in a comment, not written in a style.
      `// <Pressable style={{ backgroundColor: colors.primary }} />\nconst A = () => null;`,
    ];
    for (const source of allowed) expect(findCopies('app/x.tsx', source)).toEqual([]);
  });

  it('a label containing > does not end the tag early', () => {
    const source = `const A = () => (
  <Pressable onPress={go} accessibilityLabel="a > b">
    <Text>a > b</Text>
  </Pressable>
);
const B = () => <Pressable style={{ backgroundColor: colors.primary }} />;`;
    expect(findCopies('app/x.tsx', source)).toEqual([{ path: 'app/x.tsx', line: 6, tag: 'Pressable' }]);
  });

  it('counts per file and compares against the baseline both ways', () => {
    const counts = countByFile([
      { path: 'a.tsx', line: 1, tag: 'Pressable' },
      { path: 'a.tsx', line: 9, tag: 'Pressable' },
      { path: 'b.tsx', line: 3, tag: 'Pressable' },
    ]);
    expect(counts).toEqual({ 'a.tsx': 2, 'b.tsx': 1 });

    expect(compareToBaseline({ 'a.tsx': 1, 'b.tsx': 1 }, counts)).toEqual({
      regressions: [{ file: 'a.tsx', was: 1, now: 2 }],
      improvements: [],
    });
    // An entry whose file is clean now is an improvement too: the list shrinks.
    expect(compareToBaseline({ 'a.tsx': 2, 'c.tsx': 1 }, { 'a.tsx': 2 })).toEqual({
      regressions: [],
      improvements: [{ file: 'c.tsx', was: 1, now: 0 }],
    });
  });

  it('every baseline entry carries the ticket that converts it', () => {
    // A count with no owner is how a baseline sits there forever.
    expect(entriesWithoutIssue(baseline.files)).toEqual([]);
    expect(entriesWithoutIssue({ 'a.tsx': { count: 1, issue: 'TODO: link the conversion issue' } })).toEqual([
      'a.tsx',
    ]);
    expect(entriesWithoutIssue({ 'a.tsx': { count: 1 } })).toEqual(['a.tsx']);
    expect(entriesWithoutIssue({ 'a.tsx': { count: 1, issue: '#341' } })).toEqual([]);
  });

  it('the real tree is inside the baseline, with nothing left to lower', () => {
    const { counts } = scanTree();
    // Both directions matter: a new copy fails, and a migrated screen must lower
    // its entry in the same PR, so the baseline never reads as permission.
    expect(compareToBaseline(baselineCounts(baseline.files), counts)).toEqual({
      regressions: [],
      improvements: [],
    });
  });
});
