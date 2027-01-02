/**
 * Positive controls for the repository boundary gate (#57): every rule is
 * proven against a fixture that must fail, plus the real tree must pass.
 * A guard that cannot fail is not a guard.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { findViolations, collectFiles } = require('./checkRepositoryBoundary.cjs');

const file = (path: string, content: string) => ({ path, content });

describe('checkRepositoryBoundary (#57)', () => {
  it('rejects a table query in a hook', () => {
    const v = findViolations([
      file('features/analytics/useAnalytics.ts', "await supabase.from('analytics_cache').select('*');"),
    ]);
    expect(v).toEqual([
      { path: 'features/analytics/useAnalytics.ts', line: 1, rule: 'query-outside-repository' },
    ]);
  });

  it('rejects an RPC in a service and in lib', () => {
    const v = findViolations([
      file('features/notifications/notificationService.ts', "await supabase.rpc('lotto_register_push_token', {});"),
      file('lib/entitlements.ts', "await supabase.rpc('smart_picks_used');"),
    ]);
    expect(v.map((x: { path: string }) => x.path)).toEqual([
      'features/notifications/notificationService.ts',
      'lib/entitlements.ts',
    ]);
  });

  it('allows queries inside repositories, wherever they live', () => {
    const v = findViolations([
      file('features/results/drawsRepository.ts', "await supabase.from('draws').select('*');"),
      file('lib/entitlementsRepository.ts', "await supabase.rpc('increment_smart_picks');"),
    ]);
    expect(v).toEqual([]);
  });

  it('allows Array.from, auth calls, comments and specs', () => {
    const v = findViolations([
      file('features/sets/quickPick.ts', 'const pool = Array.from({ length: 37 });'),
      file('features/auth/useSignInScreen.ts', 'await supabase.auth.exchangeCodeForSession(code);'),
      file('features/sets/mySetsScreen.tsx', "// was supabase.from('matches') before #57"),
      file('features/results/drawsRepository.spec.ts', "mock.from('draws');"),
    ]);
    expect(v).toEqual([]);
  });

  it('rejects a space before the paren and a query after a URL on the same line', () => {
    const v = findViolations([
      file('lib/a.ts', "await supabase.from ('draws').select('*');"),
      file('lib/b.ts', "await supabase.rpc ('smart_picks_used');"),
      file('lib/c.ts', "const u = 'https://x.example'; await supabase.from('draws');"),
    ]);
    expect(v.map((x: { path: string }) => x.path)).toEqual(['lib/a.ts', 'lib/b.ts', 'lib/c.ts']);
  });

  it('allows mentions inside block comments', () => {
    const v = findViolations([
      file('lib/a.ts', "/* was supabase.from('draws') before #57 */\nconst x = 1;"),
      file('lib/b.ts', "/**\n * Queries live in repositories, not supabase.rpc('f') here.\n */\nconst y = 2;"),
    ]);
    expect(v).toEqual([]);
  });

  it('the real tree is clean', () => {
    expect(findViolations(collectFiles())).toEqual([]);
  });
});
