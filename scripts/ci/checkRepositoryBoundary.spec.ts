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

  it('the real tree is clean', () => {
    expect(findViolations(collectFiles())).toEqual([]);
  });
});
