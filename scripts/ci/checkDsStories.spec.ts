/**
 * Positive controls for the stories-in-definition-of-done gate
 * (DS-4, #212): every rule is proven against a fixture that must
 * fail, plus the real tree must pass. A guard that cannot fail is
 * not a guard. The evasion fixtures are the review-round-1
 * reproductions against PR #239 (fake/mislabeled stories, comment
 * title/registration, import without MODULES/EXPECTED, invisible
 * primitives) — each one passed the first substring-based gate.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { findViolations, collectFiles } = require('./checkDsStories.cjs');

const file = (path: string, content: string) => ({ path, content });
const primitive = (name = 'Chip') =>
  file(`design-system/primitives/${name}.tsx`, `export function ${name}() { return null; }`);
const stories = (body: string, name = 'Chip') =>
  file(`design-system/primitives/${name}.stories.tsx`, body);
const spec = (body: string) => file('design-system/primitives/stories.spec.tsx', body);

const STORY_NAMES = ['Variants', 'VariantsDark', 'VariantsDarkRtl'];
const storiesFor = (name = 'Chip', exports = STORY_NAMES) => `
import { story } from '../stories/storyDecorator';
import { ${name} } from './${name}';
export default { title: 'Primitives/${name}', component: ${name} };
const AllVariants = () => null;
${exports
  .map((storyName) => {
    const args = storyName.includes('DarkRtl')
      ? ", 'dark', 'rtl'"
      : storyName.includes('Dark')
        ? ", 'dark'"
        : storyName.includes('Rtl')
          ? ", 'light', 'rtl'"
          : '';
    return `export const ${storyName} = story(AllVariants${args});`;
  })
  .join('\n')}
`;
const GOOD_STORIES = storiesFor();

/** A stories.spec.tsx registering exactly `entries` (name -> story names). */
const specFor = (entries: Record<string, string[]>) => `
${Object.keys(entries)
  .map((name) => `import * as ${name}Stories from './${name}.stories';`)
  .join('\n')}
const MODULES = [
${Object.keys(entries)
  .map((name) => `  ['${name}', ${name}Stories],`)
  .join('\n')}
] as const;
const EXPECTED: Record<string, Record<string, number>> = {
${Object.entries(entries)
  .map(
    ([name, names]) =>
      `  ${name}: { ${names.map((storyName) => `${storyName}: 3`).join(', ')} },`,
  )
  .join('\n')}
};
`;
const GOOD_SPEC = specFor({ Chip: STORY_NAMES });

function rules(files: { path: string; content: string }[]) {
  return findViolations(files).map((v: { rule: string }) => v.rule);
}
const good = () => [primitive(), stories(GOOD_STORIES), spec(GOOD_SPEC)];

describe('checkDsStories', () => {
  it('accepts a primitive with dark/RTL stories registered in the render smoke', () => {
    expect(findViolations(good())).toEqual([]);
  });

  it('rejects a primitive with no stories file (definition of done)', () => {
    expect(rules([primitive(), spec(GOOD_SPEC)])).toEqual(['missing-stories']);
  });

  it('rejects stories without a CSF title', () => {
    const noTitle = GOOD_STORIES.replace("title: 'Primitives/Chip', ", '');
    expect(rules([primitive(), stories(noTitle), spec(GOOD_SPEC)])).toEqual([
      'missing-csf-title',
    ]);
  });

  it('rejects a story set with no dark variant', () => {
    const names = ['Variants', 'VariantsRtl', 'Sizes'];
    expect(
      rules([primitive(), stories(storiesFor('Chip', names)), spec(specFor({ Chip: names }))]),
    ).toEqual(['missing-dark-story']);
  });

  it('rejects a story set with no RTL variant', () => {
    const names = ['Variants', 'VariantsDark', 'Sizes'];
    expect(
      rules([primitive(), stories(storiesFor('Chip', names)), spec(specFor({ Chip: names }))]),
    ).toEqual(['missing-rtl-story']);
  });

  it('rejects a token single story', () => {
    const names = ['VariantsDarkRtl'];
    expect(
      rules([primitive(), stories(storiesFor('Chip', names)), spec(specFor({ Chip: names }))]),
    ).toEqual(['too-few-stories']);
  });

  it('rejects stories not registered in the render-smoke spec', () => {
    expect(rules([primitive(), stories(GOOD_STORIES), spec('')])).toEqual([
      'missing-render-smoke-registration',
    ]);
  });

  it('rejects orphan stories whose primitive is gone', () => {
    const files = [
      primitive('Text'),
      stories(storiesFor('Text'), 'Text'),
      stories(GOOD_STORIES),
      spec(specFor({ Text: STORY_NAMES })),
    ];
    expect(rules(files)).toEqual(['orphan-stories']);
  });

  it('fails closed when no primitives are found', () => {
    expect(rules([])).toEqual(['no-primitives-found']);
  });

  it('real tree is clean', () => {
    expect(findViolations(collectFiles())).toEqual([]);
  });
});

describe('checkDsStories review-round-1 evasions', () => {
  it('rejects non-story exports wearing Dark/Rtl names', () => {
    const names = ['Variants', 'RealDark', 'RealRtl'];
    const body = `${storiesFor('Chip', names)}
export const VariantsDark = 42;
export const VariantsRtl = 'nope';
export function Helper() { return null; }
`;
    expect(rules([primitive(), stories(body), spec(specFor({ Chip: names }))])).toEqual([
      'non-story-export',
      'non-story-export',
      'non-story-export',
    ]);
  });

  it('rejects a Dark-named story baked light/LTR (args, not names)', () => {
    const body = GOOD_STORIES.replace(
      "export const VariantsDark = story(AllVariants, 'dark');",
      "export const VariantsDark = story(AllVariants, 'light', 'ltr');",
    );
    expect(rules([primitive(), stories(body), spec(GOOD_SPEC)])).toEqual(['story-env-mismatch']);
  });

  it('rejects a dark story hiding behind a neutral name', () => {
    const names = ['Variants', 'VariantsDarkRtl', 'Plain'];
    const body = storiesFor('Chip', names).replace(
      'export const Plain = story(AllVariants);',
      "export const Plain = story(AllVariants, 'dark');",
    );
    expect(rules([primitive(), stories(body), spec(specFor({ Chip: names }))])).toEqual([
      'story-env-mismatch',
    ]);
  });

  it('rejects non-literal mode/direction arguments', () => {
    const body = GOOD_STORIES.replace(
      "export const VariantsDark = story(AllVariants, 'dark');",
      'export const VariantsDark = story(AllVariants, someMode);',
    );
    expect(rules([primitive(), stories(body), spec(GOOD_SPEC)])).toEqual([
      'non-literal-story-env',
    ]);
  });

  it('rejects a local fake `story` helper', () => {
    const body = GOOD_STORIES.replace(
      "import { story } from '../stories/storyDecorator';",
      'const story = (render: unknown) => ({ render, decorators: [] });',
    );
    expect(rules([primitive(), stories(body), spec(GOOD_SPEC)])).toEqual([
      'missing-story-helper-import',
    ]);
  });

  it('rejects a title that only exists in a comment', () => {
    const body = GOOD_STORIES.replace(
      "export default { title: 'Primitives/Chip', component: Chip };",
      "export default { /* title: 'Primitives/Chip' */ component: Chip };",
    );
    expect(rules([primitive(), stories(body), spec(GOOD_SPEC)])).toEqual(['missing-csf-title']);
  });

  it('rejects a title for a different primitive', () => {
    const body = GOOD_STORIES.replace("'Primitives/Chip'", "'Primitives/Other'");
    expect(rules([primitive(), stories(body), spec(GOOD_SPEC)])).toEqual(['wrong-csf-title']);
  });

  it('accepts meta via a const with a nested object before title', () => {
    const body = GOOD_STORIES.replace(
      "export default { title: 'Primitives/Chip', component: Chip };",
      `const meta = {
  parameters: { layout: 'centered' },
  title: 'Primitives/Chip',
  component: Chip,
};
export default meta;`,
    );
    expect(findViolations([primitive(), stories(body), spec(GOOD_SPEC)])).toEqual([]);
  });

  it('rejects registration that only exists in a comment', () => {
    const commented = GOOD_SPEC.split('\n')
      .map((line) => `// ${line}`)
      .join('\n');
    expect(rules([primitive(), stories(GOOD_STORIES), spec(commented)])).toEqual([
      'missing-render-smoke-registration',
    ]);
  });

  it('rejects import without MODULES (the realistic forgotten step)', () => {
    const body = `import * as ChipStories from './Chip.stories';
const EXPECTED = { Chip: { Variants: 3, VariantsDark: 3, VariantsDarkRtl: 3 } };
void ChipStories;`;
    expect(rules([primitive(), stories(GOOD_STORIES), spec(body)])).toEqual([
      'missing-render-smoke-registration',
    ]);
  });

  it('rejects import + MODULES without EXPECTED', () => {
    const body = `import * as ChipStories from './Chip.stories';
const MODULES = [['Chip', ChipStories]] as const;`;
    expect(rules([primitive(), stories(GOOD_STORIES), spec(body)])).toEqual([
      'missing-render-smoke-registration',
    ]);
  });

  it('rejects MODULES pointing at a different alias than the import', () => {
    const body = GOOD_SPEC.replace("['Chip', ChipStories]", "['Chip', OtherStories]");
    expect(rules([primitive(), stories(GOOD_STORIES), spec(body)])).toEqual([
      'registration-alias-mismatch',
    ]);
  });

  it('rejects EXPECTED that omits or invents a story', () => {
    const omitted = specFor({ Chip: ['Variants', 'VariantsDark'] });
    expect(rules([primitive(), stories(GOOD_STORIES), spec(omitted)])).toEqual([
      'expected-stories-mismatch',
    ]);
    const invented = specFor({ Chip: [...STORY_NAMES, 'FakeDarkRtl'] });
    expect(rules([primitive(), stories(GOOD_STORIES), spec(invented)])).toEqual([
      'expected-stories-mismatch',
    ]);
  });

  it('rejects stale registration for a primitive that does not exist', () => {
    const body = specFor({ Chip: STORY_NAMES, Ghost: STORY_NAMES });
    expect(rules([primitive(), stories(GOOD_STORIES), spec(body)])).toEqual([
      'stale-render-smoke-registration',
    ]);
  });

  it.each([
    ['nested primitive', 'design-system/primitives/Chip/Chip.tsx'],
    ['lowercase primitive', 'design-system/primitives/chip.tsx'],
    ['hyphenated primitive', 'design-system/primitives/Chip-Button.tsx'],
    ['PascalCase .ts component', 'design-system/primitives/Badge.ts'],
    ['barrel index', 'design-system/primitives/index.ts'],
    ['stories as .ts', 'design-system/primitives/Badge.stories.ts'],
  ])('rejects invisible primitive file: %s', (_label, path) => {
    const files = [...good(), file(path, 'export function Badge() { return null; }')];
    expect(rules(files)).toEqual(['unexpected-primitive-file']);
  });

  it('rejects a component exported from a lowercase helper .ts', () => {
    const files = [
      ...good(),
      file(
        'design-system/primitives/badge.ts',
        'export function Badge() { return null; }',
      ),
    ];
    expect(rules(files)).toEqual(['unexpected-primitive-file']);
    const alias = [
      ...good(),
      file('design-system/primitives/badge.ts', 'export const Badge = OtherBadge;'),
    ];
    expect(rules(alias)).toEqual(['unexpected-primitive-file']);
  });

  it('accepts a lowercase helper .ts with constants, hooks and a context', () => {
    const files = [
      ...good(),
      file(
        'design-system/primitives/chipTone.ts',
        `export const CHIP_TONES = ['a', 'b'];
export const ChipToneContext = createContext(null);
export function useChipTone() { return null; }
export type ChipTone = 'a' | 'b';`,
      ),
    ];
    expect(findViolations(files)).toEqual([]);
  });

  it('rejects a primitive file that does not export its component', () => {
    const files = [
      file('design-system/primitives/Chip.tsx', 'export function Other() { return null; }'),
      stories(GOOD_STORIES),
      spec(GOOD_SPEC),
    ];
    expect(rules(files)).toEqual(['primitive-export-mismatch']);
  });
});
