import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// #60: Expo template leftovers and unused hooks were deleted. Keep them out.
const root = join(__dirname, '..', '..');

const removed = [
  'components/EditScreenInfo.tsx',
  'components/StyledText.tsx',
  'components/Themed.tsx',
  'components/ExternalLink.tsx',
  'components/useClientOnlyValue.ts',
  'components/useClientOnlyValue.web.ts',
  'components/useColorScheme.ts',
  'components/useColorScheme.web.ts',
  'features/reveal/useMatches.ts',
  'features/reveal/usePendingMatches.ts',
];

describe('dead code stays removed (#60)', () => {
  it.each(removed)('%s is deleted', (file) => {
    expect(existsSync(join(root, file))).toBe(false);
  });
});

// #61: lib/trackEvent.ts had no callers; the app does not record usage events.
describe('unused trackEvent stub stays removed (#61)', () => {
  it('lib/trackEvent.ts is deleted', () => {
    expect(existsSync(join(root, 'lib/trackEvent.ts'))).toBe(false);
  });

  it('nothing calls trackEvent (walks the source files, no grep binary)', () => {
    // Walks files with fs so the guard works without grep (e.g. Windows) and
    // fails loudly if a directory is missing, instead of passing on an error.
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(join(root, dir))) {
        const rel = `${dir}/${name}`;
        if (statSync(join(root, rel)).isDirectory()) walk(rel);
        else if (/\.(ts|tsx|js|cjs|mjs)$/.test(name) && !/noDeadCode\.spec\.ts$/.test(name)) {
          if (/trackEvent/.test(readFileSync(join(root, rel), 'utf8'))) hits.push(rel);
        }
      }
    };
    // A directory that no longer exists is not a reason to fail: #104 removed
    // `constants/` entirely. Any other missing path still fails the walk loudly.
    const REQUIRED = ['app', 'features', 'lib', 'components', 'scripts'];
    const dirs = [...REQUIRED, 'constants', 'supabase/functions'];
    for (const dir of dirs) {
      if (!existsSync(join(root, dir))) {
        if (REQUIRED.includes(dir)) throw new Error(`Missing source directory: ${dir}`);
        continue;
      }
      walk(dir);
    }
    expect(hits).toEqual([]);
  });

});
