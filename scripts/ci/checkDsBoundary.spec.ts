/**
 * Positive controls for the DS boundary gate (DS-1): every rule is proven
 * against a fixture that must fail, plus the real tree must pass. A guard
 * that cannot fail is not a guard.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { findViolations, collectFiles } = require('./checkDsBoundary.cjs');

const file = (path: string, content: string) => ({ path, content });

describe('checkDsBoundary', () => {
  it('rejects DS importing app code via alias', () => {
    const v = findViolations([
      file('design-system/primitives/Text.tsx', "import { useUIStore } from '@/features/ui/uiStore';"),
    ]);
    expect(v).toEqual([
      { path: 'design-system/primitives/Text.tsx', spec: '@/features/ui/uiStore', rule: 'ds-forbidden-import' },
    ]);
  });

  it('rejects DS escaping via relative import', () => {
    const v = findViolations([
      file('design-system/theme/ThemeProvider.tsx', "import { x } from '../../lib/i18n';"),
    ]);
    expect(v.map((x: { rule: string }) => x.rule)).toEqual(['ds-relative-escape']);
  });

  it('rejects lucide imports inside DS outside icons.ts', () => {
    const v = findViolations([
      file('design-system/primitives/Button.tsx', "import { Check } from 'lucide-react-native';"),
    ]);
    expect(v.map((x: { rule: string }) => x.rule)).toEqual(['ds-lucide-outside-icons']);
  });

  it('rejects safe-area imports inside DS outside Screen.tsx, allows Screen', () => {
    const v = findViolations([
      file('design-system/primitives/Card.tsx', "import { SafeAreaView } from 'react-native-safe-area-context';"),
      file('design-system/primitives/Screen.tsx', "import { SafeAreaView } from 'react-native-safe-area-context';"),
    ]);
    expect(v).toEqual([
      { path: 'design-system/primitives/Card.tsx', spec: 'react-native-safe-area-context', rule: 'ds-safearea-outside-screen' },
    ]);
  });

  it('rejects gesture/reanimated imports inside DS outside the adopted slider files (DS-8)', () => {
    const v = findViolations([
      file('design-system/primitives/Card.tsx', "import { Gesture } from 'react-native-gesture-handler';"),
      file('design-system/primitives/Slider.tsx', "import Animated from 'react-native-reanimated';"),
      file('design-system/primitives/SliderTrack.tsx', "import { Gesture } from 'react-native-gesture-handler';\nimport Animated from 'react-native-reanimated';"),
      file('design-system/primitives/Toggle.tsx', "import Animated from 'react-native-reanimated';"),
      file('design-system/primitives/Toggle.tsx', "import { Gesture } from 'react-native-gesture-handler';"),
    ]);
    expect(v).toEqual([
      { path: 'design-system/primitives/Card.tsx', spec: 'react-native-gesture-handler', rule: 'ds-gesture-outside-slidertrack' },
      { path: 'design-system/primitives/Slider.tsx', spec: 'react-native-reanimated', rule: 'ds-reanimated-outside-slider' },
      { path: 'design-system/primitives/Toggle.tsx', spec: 'react-native-gesture-handler', rule: 'ds-gesture-outside-slidertrack' },
    ]);
  });

  it('rejects app-side lucide imports outside icons.ts (DS-9, D3)', () => {
    const v = findViolations([
      file('features/profile/profileScreen.tsx', "import { User } from 'lucide-react-native';"),
      file('app/(tabs)/_layout.tsx', "import { Plus } from 'lucide-react-native/dist/esm/icons/plus';"),
      file('components/proGate.tsx', "const { Lock } = require('lucide-react-native');"),
      file('features/profile/profileScreen.spec.tsx', "import { User } from 'lucide-react-native';"),
      file('.rnstorybook/preview.tsx', "import { X } from 'lucide-react-native';"),
      file('design-system/primitives/Icon.tsx', "import { Check } from 'lucide-react-native/dist/esm/icons/check';"),
    ]);
    expect(v.map((x: { rule: string }) => x.rule)).toEqual([
      'app-lucide-outside-icons',
      'app-lucide-outside-icons',
      'app-lucide-outside-icons',
      'app-lucide-outside-icons',
      'app-lucide-outside-icons',
      'ds-lucide-outside-icons',
    ]);
  });

  it('rejects lucide via node_modules path specifiers (review R1)', () => {
    const v = findViolations([
      file('features/profile/profileScreen.tsx', "import { User } from '../../node_modules/lucide-react-native';"),
      file('features/profile/profileScreen.tsx', "import { User } from '@/node_modules/lucide-react-native';"),
      file('app/(tabs)/_layout.tsx', "import { Plus } from '../../node_modules/lucide-react-native/dist/esm/icons/plus';"),
      file('design-system/primitives/Button.tsx', "import { Check } from '../../node_modules/lucide-react-native';"),
      // The one sanctioned importer stays sanctioned in any spelling.
      file('design-system/icons.ts', "export { Check } from '../node_modules/lucide-react-native';"),
    ]);
    expect(v.map((x: { rule: string }) => x.rule)).toEqual([
      'app-lucide-outside-icons',
      'app-lucide-outside-icons',
      'app-lucide-outside-icons',
      'ds-lucide-outside-icons',
    ]);
  });

  it('resolves dot/empty/.. segments after node_modules (review R2)', () => {
    const v = findViolations([
      file('scripts/thing.cjs', "const { User } = require('../../node_modules/./lucide-react-native');"),
      file('features/profile/profileScreen.tsx', "import { User } from '../../node_modules//lucide-react-native';"),
      file('app/x.tsx', "const m = await import('../../node_modules/react-native/../lucide-react-native');\nvoid m;"),
      // The sanctioned importer stays sanctioned in dot-segment
      // spelling, and DS peer identity is judged the same way:
      // Screen may import safe-area through a dot segment, Card
      // may not through a popped segment.
      file('design-system/icons.ts', "export { Check } from '../node_modules/./lucide-react-native';"),
      file('design-system/primitives/Screen.tsx', "import { SafeAreaView } from '../../node_modules/./react-native-safe-area-context';"),
      file('design-system/primitives/Card.tsx', "import { SafeAreaView } from '../../node_modules/foo/../react-native-safe-area-context';"),
      // Escaping above the package root is not lucide: the
      // icons.ts traversal actually imports lib/theme and is a
      // forbidden DS import, not a sanctioned lucide import;
      // the app-side form names no banned package at all.
      file('design-system/icons.ts', "export { x } from '../node_modules/lucide-react-native/../../lib/theme';"),
      file('features/profile/profileScreen.tsx', "import { x } from '../../node_modules/lucide-react-native/../../lib/theme';"),
    ]);
    expect(v.map((x: { path: string; rule: string }) => [x.path, x.rule])).toEqual([
      ['scripts/thing.cjs', 'app-lucide-outside-icons'],
      ['features/profile/profileScreen.tsx', 'app-lucide-outside-icons'],
      ['app/x.tsx', 'app-lucide-outside-icons'],
      ['design-system/primitives/Card.tsx', 'ds-safearea-outside-screen'],
      ['design-system/icons.ts', 'ds-forbidden-import'],
    ]);
  });

  it('rejects lucide imports in e2e/ and scripts/ too (review R1)', () => {
    const v = findViolations([
      file('e2e/flows.spec.ts', "import { User } from 'lucide-react-native';"),
      file('scripts/thing.cjs', "const { User } = require('lucide-react-native');"),
      file('scripts/ci/thing.spec.ts', "import { User } from '../../node_modules/lucide-react-native';"),
      // Fixture strings naming the package are not imports.
      file('scripts/ci/thing.spec.ts', 'const s = "import { User } from \'lucide-react-native\'";\nvoid s;'),
      // The deep-import tooling exemption is unchanged.
      file('scripts/fixture.ts', "import { spacing } from '@/design-system/tokens/scales';"),
    ]);
    expect(v.map((x: { rule: string }) => x.rule)).toEqual([
      'app-lucide-outside-icons',
      'app-lucide-outside-icons',
      'app-lucide-outside-icons',
    ]);
  });

  it('allows icons.* barrel consumption and jest.mock of the lucide module (DS-9)', () => {
    const v = findViolations([
      file('features/profile/profileScreen.tsx', "import { icons } from '@/design-system';\nconst u = icons.User;"),
      file('features/sets/components/saveButton.spec.tsx', "jest.mock('lucide-react-native', () => ({}));"),
      file('design-system/icons.ts', "export { Check } from 'lucide-react-native';"),
    ]);
    expect(v).toEqual([]);
  });

  it('rejects app deep imports into the DS', () => {
    const v = findViolations([
      file('features/profile/profileScreen.tsx', "import { spacing } from '@/design-system/tokens/scales';"),
      file('lib/theme.ts', "import { spacing } from '../design-system/tokens/scales';"),
    ]);
    expect(v.map((x: { rule: string }) => x.rule)).toEqual([
      'app-deep-ds-import',
      'app-deep-ds-import',
    ]);
  });

  it('allows barrel imports, DS-internal relative imports, icons.ts lucide', () => {
    const v = findViolations([
      file('app/_layout.tsx', "import { ThemeProvider } from '@/design-system';"),
      file('design-system/theme/ThemeProvider.tsx', "import { spacing } from '../tokens';\nimport { useColorScheme } from 'react-native';"),
      file('design-system/icons.ts', "export { Check } from 'lucide-react-native';"),
      file('design-system/index.ts', "export * from './tokens';"),
    ]);
    expect(v).toEqual([]);
  });

  it('rejects template-literal and comment-obfuscated specifiers', () => {
    const v = findViolations([
      file('design-system/primitives/Text.tsx', 'const m = await import(`@/features/ui/uiStore`);'),
      file('design-system/primitives/Text.tsx', "import { x } from /* sneaky */ '@/lib/i18n';"),
      file('design-system/primitives/Text.tsx', 'const m = await import(`../../features/${name}`);'),
      file('app/index.tsx', 'const m = await import(`@/design-system/${name}`);'),
    ]);
    expect(v.map((x: { rule: string }) => x.rule)).toEqual([
      'ds-forbidden-import',
      'ds-forbidden-import',
      'dynamic-import-specifier',
      'dynamic-import-specifier',
    ]);
  });

  it('rejects deep imports from specs too (matches ESLint)', () => {
    const v = findViolations([
      file('features/profile/profileScreen.spec.tsx', "import { spacing } from '@/design-system/tokens/scales';"),
    ]);
    expect(v.map((x: { rule: string }) => x.rule)).toEqual(['app-deep-ds-import']);
  });

  it('rejects deep imports from any top-level dir or repo root', () => {
    const v = findViolations([
      file('locales/en.ts', "import { spacing } from '@/design-system/tokens/scales';"),
      file('rootThing.ts', "import { spacing } from './design-system/tokens/scales';"),
      file('future-dir/thing.mjs', "import { spacing } from '@/design-system/tokens/scales';"),
    ]);
    expect(v.map((x: { rule: string }) => x.rule)).toEqual([
      'app-deep-ds-import',
      'app-deep-ds-import',
      'app-deep-ds-import',
    ]);
  });

  it('allows .rnstorybook to deep-import only design-system/stories/* (DS-4)', () => {
    const allowed = findViolations([
      file(
        '.rnstorybook/StoryEnvDecorator.tsx',
        "import { StoryEnvProvider } from '../design-system/stories/storyDecorator';",
      ),
      file('.rnstorybook/preview.tsx', "import { Text } from '@/design-system';"),
    ]);
    expect(allowed).toEqual([]);
    const rejected = findViolations([
      file(
        '.rnstorybook/StoryEnvDecorator.tsx',
        "import { Text } from '../design-system/primitives/Text';",
      ),
      file(
        'app/storybook.tsx',
        "import { StoryEnvProvider } from '../design-system/stories/storyDecorator';",
      ),
    ]);
    expect(rejected.map((x: { rule: string }) => x.rule)).toEqual([
      'app-deep-ds-import',
      'app-deep-ds-import',
    ]);
  });

  it('rejects traversal through the .rnstorybook stories exception (review round 1)', () => {
    // Every one of these passed the unanchored prefix regex.
    const traversals = [
      '../design-system/stories/../../primitives/Button',
      '@/design-system/stories/../primitives/Button',
      '../design-system/stories/../../lib/theme',
      '../../evil/design-system/stories/x',
      '../design-system/stories/./storyDecorator',
      '../design-system//stories/storyDecorator',
      '../design-system/stories/nested/storyDecorator',
      './../design-system/stories/storyDecorator',
      '..\\design-system\\stories\\storyDecorator',
      '../Design-System/stories/storyDecorator',
    ];
    const v = findViolations(
      traversals.map((spec) =>
        file('.rnstorybook/StoryEnvDecorator.tsx', `import { x } from '${spec}';`),
      ),
    );
    expect(v.map((x: { rule: string }) => x.rule)).toEqual(
      traversals.map(() => 'app-deep-ds-import'),
    );
    // A nested .rnstorybook importer cannot claim ../ is the root.
    const nested = findViolations([
      file(
        '.rnstorybook/nested/thing.tsx',
        "import { StoryEnvProvider } from '../design-system/stories/storyDecorator';",
      ),
    ]);
    expect(nested.map((x: { rule: string }) => x.rule)).toEqual(['app-deep-ds-import']);
    // The canonical forms stay allowed: relative, alias, with extension.
    const allowed = findViolations([
      file(
        '.rnstorybook/StoryEnvDecorator.tsx',
        "import { StoryEnvProvider } from '../design-system/stories/storyDecorator';",
      ),
      file(
        '.rnstorybook/preview.tsx',
        "import { StoryEnvProvider } from '@/design-system/stories/storyDecorator.tsx';",
      ),
    ]);
    expect(allowed).toEqual([]);
  });

  it('rejects non-literal dynamic import/require inside DS', () => {
    const v = findViolations([
      file('design-system/primitives/Text.tsx', 'const m = await import(spec);'),
      file('design-system/primitives/Text.tsx', 'const m = require(name);'),
    ]);
    expect(v.map((x: { rule: string }) => x.rule)).toEqual([
      'dynamic-import-specifier',
      'dynamic-import-specifier',
    ]);
  });

  it('rejects variable-indirection require/import in app and .rnstorybook code (review round 2)', () => {
    const v = findViolations([
      file(
        'app/storybook.tsx',
        "const p = '../design-system/primitives/Button';\nconst m = require(p);",
      ),
      file('features/profile/thing.ts', 'const m = await import(p);'),
      file('.rnstorybook/evil.tsx', 'const m = require(p);'),
      file('lib/thing.ts', "const m = require('../' + p);"),
      file('components/thing.tsx', 'const m = require(`../${p}`);'),
    ]);
    expect(v.map((x: { rule: string }) => x.rule)).toEqual([
      'dynamic-import-specifier',
      'dynamic-import-specifier',
      'dynamic-import-specifier',
      'dynamic-import-specifier',
      'dynamic-import-specifier',
    ]);
  });

  it('allows plain-literal require/import in app code and mentions inside literals/comments', () => {
    const v = findViolations([
      file('app/_layout.tsx', "const font = require('../assets/fonts/SpaceMono-Regular.ttf');"),
      file('features/profile/thing.ts', "const m = await import('./lazy');"),
      file('features/profile/thing2.ts', 'const m = await import(`./lazy`);'),
      file(
        'app/docs.tsx',
        'const a = "require(p)";\n// import(p)\nconst b = `require(p)`;\nvoid a;\nvoid b;',
      ),
      // Spec files are exempt from the plain-literal rule (they
      // cannot ship); their literal deep imports stay banned above.
      file('features/profile/thing.spec.tsx', 'const m = require(p);'),
    ]);
    expect(v).toEqual([]);
  });

  it('does not treat an import written inside a string as an import', () => {
    const v = findViolations([
      file(
        'app/docs.tsx',
        'const a = "import { Button } from \'../design-system/primitives/Button\'";\nvoid a;',
      ),
    ]);
    expect(v).toEqual([]);
  });

  it('collectFiles does not exempt nested dirs with exempt basenames', () => {
    // findViolations alone cannot catch a walk() skip; build a temp tree.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('node:fs');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const os = require('node:os');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require('node:path');
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-boundary-'));
    try {
      fs.mkdirSync(path.join(tmp, 'design-system', 'docs'), { recursive: true });
      fs.writeFileSync(
        path.join(tmp, 'design-system', 'docs', 'evil.ts'),
        "import { x } from '../../../lib/i18n';",
      );
      fs.mkdirSync(path.join(tmp, 'features', 'scripts'), { recursive: true });
      fs.writeFileSync(
        path.join(tmp, 'features', 'scripts', 'evil.ts'),
        "import { spacing } from '../../design-system/tokens/scales';",
      );
      fs.mkdirSync(path.join(tmp, 'scripts'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'scripts', 'fixture.ts'), "import { spacing } from '@/design-system/tokens/scales';");
      // e2e/ and scripts/ are collected for the lucide ban even
      // though deep imports there stay exempt (review R1).
      fs.writeFileSync(path.join(tmp, 'scripts', 'glyph.cjs'), "const { User } = require('lucide-react-native');");
      fs.mkdirSync(path.join(tmp, 'e2e'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'e2e', 'glyph.spec.ts'), "import { User } from 'lucide-react-native';");
      // .rnstorybook is scanned despite the dot prefix (DS-4).
      fs.mkdirSync(path.join(tmp, '.rnstorybook'), { recursive: true });
      fs.writeFileSync(
        path.join(tmp, '.rnstorybook', 'evil.tsx'),
        "import { Text } from '../design-system/primitives/Text';",
      );
      const v = findViolations(collectFiles(tmp));
      expect(v.map((x: { path: string }) => x.path).sort()).toEqual([
        '.rnstorybook/evil.tsx',
        'design-system/docs/evil.ts',
        'e2e/glyph.spec.ts',
        'features/scripts/evil.ts',
        'scripts/glyph.cjs',
      ]);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('real tree is clean', () => {
    expect(findViolations(collectFiles())).toEqual([]);
  });
});

describe('checkDsBoundary review-round-3 JSX closing tags', () => {
  it('flags same-line require(p) after a JSX closing tag', () => {
    // The blanker opened a "regex" at the slash of </Chip> and
    // blanked the rest of the line, so this returned no violation
    // while the same require(p) on the next line was flagged.
    const v = findViolations([
      file('app/x.tsx', 'const A = () => <Chip>Hi</Chip>; const m = require(p);'),
      file('app/y.tsx', 'const A = () => <><Chip>Hi</Chip></>; const m = require(p);'),
      file('app/z.tsx', 'const A = () => <Foo.Bar>Hi</Foo.Bar>; const m = await import(p);'),
    ]);
    expect(v.map((x: { rule: string }) => x.rule)).toEqual([
      'dynamic-import-specifier',
      'dynamic-import-specifier',
      'dynamic-import-specifier',
    ]);
  });

  it('still blanks regex literals (closing-tag fix must not desync them)', () => {
    const v = findViolations([
      // require(p) inside a regex pattern is not a require call.
      file('app/a.tsx', 'const r = /require\\(p\\)/;'),
      // Character-class slash does not end the regex; the real
      // require(p) after it on the same line is still flagged.
      file('app/b.tsx', 'const r = /[/]/; const m = require(p);'),
      // A regex right after a `<` comparison still opens (its
      // pattern is not Ident>, so it is not a closing tag), and
      // code after it stays visible.
      file('app/c.tsx', 'if (a < /x/.source.length) { const m = require(p); }'),
      // Pin that the regex after `<` still opens, not just that
      // following code stays visible (review round 4 Nit): with
      // an unescaped require(p) inside the pattern, an overbroad
      // mutant guard (any slash after `<` treated as a closing
      // tag) leaves the pattern-internal require(p) visible and
      // false-positives both of these. The app/c.tsx form above
      // cannot catch that mutant — require(p) after the regex
      // is flagged either way.
      file('app/e.tsx', 'if (a </require(p)/.source.length) {}'),
      file('app/f.tsx', 'if (a < /require(p)/.source.length) {}'),
      // Division is not a regex start; what follows stays visible.
      file('app/d.tsx', 'const q = a / b; const m = require(p);'),
    ]);
    expect(v.map((x: { path: string; rule: string }) => [x.path, x.rule])).toEqual([
      ['app/b.tsx', 'dynamic-import-specifier'],
      ['app/c.tsx', 'dynamic-import-specifier'],
      ['app/d.tsx', 'dynamic-import-specifier'],
    ]);
  });
});

describe('specifierIdentity (shared by both DS gates, review R2)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { effectiveSpecifier } = require('./specifierIdentity.cjs');

  it('resolves the segment stack after node_modules', () => {
    expect(effectiveSpecifier('../../node_modules/lucide-react-native')).toBe('lucide-react-native');
    expect(effectiveSpecifier('../../node_modules/./lucide-react-native')).toBe('lucide-react-native');
    expect(effectiveSpecifier('../../node_modules//lucide-react-native')).toBe('lucide-react-native');
    expect(effectiveSpecifier('../../node_modules/foo/../lucide-react-native')).toBe('lucide-react-native');
    expect(effectiveSpecifier('../../node_modules/react-native/../lucide-react-native/dist/x')).toBe(
      'lucide-react-native/dist/x',
    );
    expect(effectiveSpecifier('..\\node_modules\\.\\lucide-react-native')).toBe('lucide-react-native');
  });

  it('escaping above the package root is not that package', () => {
    expect(effectiveSpecifier('../node_modules/lucide-react-native/../../lib/theme')).toBe('../lib/theme');
    expect(effectiveSpecifier('../../node_modules/foo/../../lib/theme')).toBe('../lib/theme');
  });

  it('leaves specifiers without node_modules separator-normalized only', () => {
    expect(effectiveSpecifier('lucide-react-native')).toBe('lucide-react-native');
    expect(effectiveSpecifier('../tokens')).toBe('../tokens');
    expect(effectiveSpecifier('@/design-system')).toBe('@/design-system');
  });
});
