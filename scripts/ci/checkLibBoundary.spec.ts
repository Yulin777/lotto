/**
 * Lib boundary gate (#67): lib/ must not import features/, one exact
 * pinned exception (entitlements -> setStore) until that dependency is
 * inverted. Fixtures prove the guard can fail; the real tree must pass.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { findViolations, collectFiles } = require('./checkLibBoundary.cjs');

describe('checkLibBoundary', () => {
  it('passes on the real lib tree', () => {
    expect(findViolations(collectFiles())).toEqual([]);
  });

  it('flags a new lib -> features import', () => {
    const files = [{ path: 'lib/theme.ts', content: "import { useUIStore } from '@/features/ui/uiStore';" }];
    expect(findViolations(files)).toHaveLength(1);
  });

  it('flags a relative lib -> features import and dynamic import', () => {
    const files = [
      { path: 'lib/a.ts', content: "import x from '../features/sets/setStore';" },
      { path: 'lib/b.ts', content: "const m = await import('@/features/auth');" },
    ];
    expect(findViolations(files)).toHaveLength(2);
  });

  it('allows only the exact pinned exception', () => {
    const ok = [{ path: 'lib/entitlements.ts', content: "import { useSetStore } from '@/features/sets/setStore';" }];
    expect(findViolations(ok)).toEqual([]);
    const other = [{ path: 'lib/entitlements.ts', content: "import { useUIStore } from '@/features/ui/uiStore';" }];
    expect(findViolations(other)).toHaveLength(1);
    const sameSpecifierOtherFile = [{ path: 'lib/other.ts', content: "import { useSetStore } from '@/features/sets/setStore';" }];
    expect(findViolations(sameSpecifierOtherFile)).toHaveLength(1);
  });

  it('ignores comments and spec files', () => {
    const files = [
      { path: 'lib/a.ts', content: "// import x from '@/features/sets/setStore'" },
      { path: 'lib/a.spec.ts', content: "import x from '@/features/sets/setStore';" },
    ];
    expect(findViolations(files)).toEqual([]);
  });
});
