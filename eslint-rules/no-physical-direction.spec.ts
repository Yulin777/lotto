import { Linter } from 'eslint';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const rule = require('./no-physical-direction');

const linter = new Linter({ configType: 'flat' });
const config = [
  {
    files: ['**/*.tsx'],
    plugins: { lotto: { rules: { 'no-physical-direction': rule } } },
    linterOptions: { noInlineConfig: true },
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: { 'lotto/no-physical-direction': 'error' as const },
  },
];
const lint = (code: string) => linter.verify(code, config as any, 'a.tsx').filter((m) => m.ruleId === 'lotto/no-physical-direction');

describe('lotto/no-physical-direction', () => {
  it.each(['marginLeft', 'marginRight', 'paddingLeft', 'paddingRight', 'left', 'right'])('flags %s', (prop) => {
    expect(lint(`const s = { ${prop}: 4 };`)).toHaveLength(1);
  });

  it('allows logical and direction-neutral props', () => {
    expect(lint('const s = { marginStart: 4, paddingEnd: 2, gap: 8, marginHorizontal: 3 };')).toHaveLength(0);
  });

  it('allows a physical prop when the rtl-allow comment explains why', () => {
    const code = '// rtl-allow -- forced-LTR row\nconst s = { left: 3 };';
    expect(lint(code)).toHaveLength(0);
  });

  it('rejects an rtl-allow comment without a reason', () => {
    const code = '// rtl-allow\nconst s = { left: 3 };';
    const msgs = lint(code);
    expect(msgs).toHaveLength(1);
    expect(msgs[0].message).toContain('must explain why');
  });

  it('still honours an eslint-disable, so old suppressions do not silently fail', () => {
    const code = '// eslint-disable-next-line lotto/no-physical-direction -- forced-LTR row\nconst s = { left: 3 };';
    expect(lint(code)).toHaveLength(0);
  });

  it('ignores hitSlop and translation params', () => {
    expect(lint('const a = <V hitSlop={{ top: 1, left: 2, right: 2 }} />;')).toHaveLength(0);
    expect(lint("const a = t('bulk.savedLeft', { left: 2 });")).toHaveLength(0);
  });
});
