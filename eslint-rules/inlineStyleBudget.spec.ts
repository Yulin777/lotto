import { Linter } from 'eslint';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const rule = require('./inlineStyleBudget');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const tsParser = require('@typescript-eslint/parser');

const linter = new Linter({ configType: 'flat' });
const config = [
  {
    files: ['**/*.tsx'],
    plugins: { lotto: { rules: { 'inline-style-budget': rule } } },
    linterOptions: { noInlineConfig: true },
    languageOptions: { parser: tsParser, parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: { 'lotto/inline-style-budget': 'error' as const },
  },
];
const lint = (code: string) =>
  linter.verify(code, config as any, 'a.tsx').filter((m) => m.ruleId === 'lotto/inline-style-budget');

const props = (n: number) =>
  Array.from({ length: n }, (_, i) => `p${i}: ${i}`).join(', ');

describe('lotto/inline-style-budget', () => {
  it('allows an inline style at the budget', () => {
    expect(lint(`const A = () => <View style={{ ${props(4)} }} />;`)).toHaveLength(0);
  });

  it('flags a literal over the budget', () => {
    expect(lint(`const A = () => <View style={{ ${props(5)} }} />`)).toHaveLength(1);
  });

  it('counts the array form, the idiomatic way to write RN styles', () => {
    expect(lint(`const A = () => <View style={[styles.card, { ${props(9)} }]} />`)).toHaveLength(1);
  });

  it('counts both branches of a ternary', () => {
    expect(lint(`const A = ({on}) => <View style={on ? { ${props(6)} } : { ${props(1)} }} />`)).toHaveLength(1);
  });

  it('counts the right side of a && expression', () => {
    expect(lint(`const A = ({on}) => <View style={on && { ${props(6)} }} />`)).toHaveLength(1);
  });

  it('counts the style props that are not called style', () => {
    expect(lint(`const A = () => <ScrollView contentContainerStyle={{ ${props(7)} }} />`)).toHaveLength(1);
    expect(lint(`const A = () => <Text textStyle={{ ${props(7)} }} />`)).toHaveLength(1);
  });

  it('leaves a non-style prop alone', () => {
    expect(lint(`const A = () => <View title={{ ${props(9)} }} />`)).toHaveLength(0);
  });

  it('flags a spread as over budget by itself', () => {
    expect(lint('const A = () => <View style={{ ...base }} />;')).toHaveLength(1);
    expect(lint('const A = () => <View style={{ ...base, opacity: 1 }} />;')).toHaveLength(1);
  });

  it('unwraps as / satisfies / non-null wrappers', () => {
    expect(lint(`const A = () => <View style={{ ${props(6)} } as const} />;`)).toHaveLength(1);
    expect(lint(`const A = () => <View style={{ ${props(6)} } satisfies object} />;`)).toHaveLength(1);
    expect(lint(`const A = () => <View style={{ ${props(4)} } as const} />;`)).toHaveLength(0);
  });

  it('sums split array entries against the budget', () => {
    expect(lint(`const A = () => <View style={[{ ${props(3)} }, { ${props(3)} }]} />;`)).toHaveLength(1);
    expect(lint(`const A = () => <View style={[{ ${props(2)} }, { ${props(2)} }]} />;`)).toHaveLength(0);
  });

  it('counts || and ?? branches', () => {
    expect(lint(`const A = ({s}) => <View style={s || { ${props(6)} }} />;`)).toHaveLength(1);
    expect(lint(`const A = ({s}) => <View style={s ?? { ${props(6)} }} />;`)).toHaveLength(1);
  });

  it('counts objects returned from a Pressable style function', () => {
    expect(
      lint(`const A = () => <Pressable style={({ pressed }) => [styles.base, { ${props(9)} }]} />;`),
    ).toHaveLength(1);
    expect(
      lint(`const A = () => <Pressable style={({ pressed }) => ({ ${props(5)} })} />;`),
    ).toHaveLength(1);
    expect(
      lint(
        `const A = () => <Pressable style={({ pressed }) => { return [styles.base, { ${props(6)} }]; }} />;`,
      ),
    ).toHaveLength(1);
    expect(
      lint(`const A = () => <Pressable style={({ pressed }) => [styles.base, { ${props(4)} }]} />;`),
    ).toHaveLength(0);
    expect(
      lint('const A = () => <Pressable style={({ pressed }) => [styles.base, pressed && styles.pressed]} />;'),
    ).toHaveLength(0);
  });

  it('counts returns nested in if/try/switch blocks of a style function', () => {
    // Positive controls (#229 round 2): both shapes probe-evaded the
    // top-level-returns-only counting with 0 reports.
    expect(
      lint(
        `const A = () => <Pressable style={({ pressed }) => { if (pressed) return { ${props(9)} }; return {}; }} />;`,
      ),
    ).toHaveLength(1);
    expect(
      lint(
        `const A = () => <Pressable style={({ pressed }) => { try { return { ${props(9)} }; } catch { return {}; } }} />;`,
      ),
    ).toHaveLength(1);
    expect(
      lint(
        `const A = () => <Pressable style={({ pressed }) => { switch (pressed) { case true: return { ${props(9)} }; default: return {}; } }} />;`,
      ),
    ).toHaveLength(1);
    expect(
      lint(
        `const A = () => <Pressable style={({ pressed }) => { if (pressed) return { ${props(4)} }; return {}; }} />;`,
      ),
    ).toHaveLength(0);
  });

  it('resolves same-function variable returns in a style function', () => {
    expect(
      lint(`const A = () => <Pressable style={({ pressed }) => { const s = { ${props(9)} }; return s; }} />;`),
    ).toHaveLength(1);
    expect(
      lint(
        `const A = () => <Pressable style={({ pressed }) => { const s = { ${props(9)} }; return [styles.base, s]; }} />;`,
      ),
    ).toHaveLength(1);
    // Branch assignment: the large binding counts, not the small one.
    expect(
      lint(
        `const A = () => <Pressable style={({ pressed }) => { let s = {}; if (pressed) s = { ${props(9)} }; return s; }} />;`,
      ),
    ).toHaveLength(1);
    expect(
      lint(`const A = () => <Pressable style={({ pressed }) => { const s = { ${props(4)} }; return s; }} />;`),
    ).toHaveLength(0);
    // Unresolvable references are still not guessed at.
    expect(lint('const A = () => <Pressable style={({ pressed }) => styles.base} />;')).toHaveLength(0);
    expect(
      lint('const A = ({s}) => <Pressable style={({ pressed }) => { return s; }} />;'),
    ).toHaveLength(0);
  });

  it('cannot see the size of a reference, so it does not guess', () => {
    expect(lint('const A = ({s}) => <View style={s} />;')).toHaveLength(0);
    expect(lint('const A = () => <View style={styles.card} />;')).toHaveLength(0);
  });
});
