/**
 * Cross-feature gate (#67): features import each other only via barrels.
 * Fixtures prove it can fail; the real tree must pass.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { findViolations, collectFiles } = require('./checkCrossFeatureImports.cjs');

describe('checkCrossFeatureImports', () => {
  it('passes on the real features tree', () => {
    expect(findViolations(collectFiles())).toEqual([]);
  });

  it('flags deep alias and relative cross-feature imports', () => {
    const files = [
      { path: 'features/sets/a.ts', content: "import { useDraws } from '@/features/results/useDraws';" },
      { path: 'features/sets/b.ts', content: "import { RevealCard } from '../reveal/components/revealCard';" },
      { path: 'features/sets/c.ts', content: "import x from '@/features/../features/results/useDraws';" },
    ];
    expect(findViolations(files)).toHaveLength(3);
  });

  it('allows barrels, same-feature deep imports and app imports', () => {
    const files = [
      { path: 'features/sets/a.ts', content: "import { useDraws } from '@/features/results';" },
      { path: 'features/sets/b.ts', content: "import { useSetStore } from '@/features/sets/setStore';" },
      { path: 'features/sets/c.ts', content: "import { x } from './components/setCard';" },
      { path: 'app/modal/guruPick.tsx', content: "import { StarCounter } from '@/features/sets/components/starCounter';" },
    ];
    expect(findViolations(files)).toEqual([]);
  });

  it('flags node_modules-escape spellings anchored at the alias root', () => {
    const files = [
      { path: 'features/sets/components/a.ts', content: "import { useDraws } from '@/node_modules/../features/results/useDraws';" },
      { path: 'features/sets/a.ts', content: "import { useDraws } from '@/features/sets/node_modules/../../results/useDraws';" },
      { path: 'features/shared.ts', content: "import { useDraws } from '@/features/results/useDraws';" },
    ];
    expect(findViolations(files)).toHaveLength(3);
  });

  it('flags side-effect and template deep imports, ignores strings', () => {
    const files = [
      { path: 'features/sets/a.ts', content: "import '@/features/results/useDraws';" },
      { path: 'features/sets/b.ts', content: 'const m = await import(`@/features/results/useDraws`);' },
      { path: 'features/sets/c.ts', content: 'const s = "from \'@/features/results/useDraws\'";' },
    ];
    expect(findViolations(files)).toHaveLength(2);
  });
});
