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

describe('checkLibBoundary evasions (review R1)', () => {
  const flag = (content: string, path = 'lib/theme.ts') =>
    expect(findViolations([{ path, content }])).toHaveLength(1);

  it('flags side-effect, template-literal and multiline specifiers', () => {
    flag("import '@/features/auth';");
    flag("import '../features/auth';");
    flag('const m = await import(`@/features/auth`);');
    flag("import {\n  useUIStore,\n} from\n  '@/features/ui/uiStore';");
    flag("export { useUIStore } from '@/features/ui/uiStore';");
  });

  it('flags non-canonical spellings that resolve into features/', () => {
    flag("import x from '@//features/auth';");
    flag("import x from '@/./features/auth';");
    flag("import x from '@/lib/../features/auth';");
    flag("import x from '..\\\\features\\\\auth';");
    flag("import x from '../features/sets/setStore.ts';");
  });

  it('does not flag mentions inside strings or comments', () => {
    const files = [
      { path: 'lib/a.ts', content: 'const s = "from \'@/features/auth\'";' },
      { path: 'lib/b.ts', content: "/* import x from '@/features/auth' */" },
    ];
    expect(findViolations(files)).toEqual([]);
  });

  it('collects js/jsx/mjs/cjs files and fails closed on empty', () => {
    const { mkdtempSync, mkdirSync, writeFileSync } = require('node:fs');
    const { tmpdir } = require('node:os');
    const { join } = require('node:path');
    const dir = mkdtempSync(join(tmpdir(), 'lib-boundary-'));
    mkdirSync(join(dir, 'lib'));
    writeFileSync(join(dir, 'lib', 'evil.jsx'), "import '@/features/auth';");
    writeFileSync(join(dir, 'lib', 'evil.mjs'), "import '@/features/auth';");
    const files = collectFiles(dir);
    expect(files.map((f: { path: string }) => f.path).sort()).toEqual([
      'lib/evil.jsx',
      'lib/evil.mjs',
    ]);
    expect(findViolations(files)).toHaveLength(2);
    const empty = mkdtempSync(join(tmpdir(), 'lib-boundary-empty-'));
    mkdirSync(join(empty, 'lib'));
    expect(() => collectFiles(empty)).toThrow('collected no lib files');
  });
});
