/**
 * Positive controls for the stories-in-definition-of-done gate
 * (DS-4, #212): every rule is proven against a fixture that must
 * fail, plus the real tree must pass. A guard that cannot fail is
 * not a guard. The evasion fixtures are the review-round-1 and
 * round-2 reproductions against PR #239 (fake/mislabeled stories,
 * comment title/registration, import without MODULES/EXPECTED,
 * invisible primitives, registration/helper-import/exports faked
 * inside string/template literals, empty or wrong-primitive
 * renders) — each one passed an earlier version of the gate.
 * Round 3 is the inverse: honest one-line stories the blanker
 * rejected by treating a JSX closing tag as a regex literal.
 * Round 4 is the same family one layer down: the structural
 * scanners treated an apostrophe in JSX text (Don't) as a
 * string delimiter and rejected honest inline stories.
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
const AllVariants = () => <${name} />;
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

describe('checkDsStories review-round-2 evasions', () => {
  it('rejects registration that only exists in a template literal', () => {
    const body = `const fake = \`${GOOD_SPEC}\`;
const MODULES = [];
const EXPECTED = {};
void fake;`;
    expect(rules([primitive(), stories(GOOD_STORIES), spec(body)])).toEqual([
      'missing-render-smoke-registration',
    ]);
  });

  it('rejects a helper import that only exists in a string, with a local fake story', () => {
    const body = GOOD_STORIES.replace(
      "import { story } from '../stories/storyDecorator';",
      `const x = "import { story } from '../stories/storyDecorator'";
const story = (render: unknown) => ({ render, decorators: [(S: unknown) => S] });
void x;`,
    );
    expect(rules([primitive(), stories(body), spec(GOOD_SPEC)])).toEqual([
      'missing-story-helper-import',
    ]);
  });

  it('rejects dark/RTL exports that only exist in a template literal', () => {
    const body = GOOD_STORIES.replace(
      "export const VariantsDark = story(AllVariants, 'dark');\n" +
        "export const VariantsDarkRtl = story(AllVariants, 'dark', 'rtl');",
      'const fake = `\n' +
        "export const VariantsDark = story(AllVariants, 'dark');\n" +
        "export const VariantsDarkRtl = story(AllVariants, 'dark', 'rtl');\n" +
        '`;\nvoid fake;',
    );
    expect(rules([primitive(), stories(body), spec(GOOD_SPEC)])).toEqual([
      'too-few-stories',
      'missing-dark-story',
      'missing-rtl-story',
      'expected-stories-mismatch',
    ]);
  });

  it('rejects a CSF title that only exists in a string', () => {
    const body = GOOD_STORIES.replace(
      "export default { title: 'Primitives/Chip', component: Chip };",
      `const fake = "export default { title: 'Primitives/Chip', component: Chip }";
void fake;
export default { component: Chip };`,
    );
    expect(rules([primitive(), stories(body), spec(GOOD_SPEC)])).toEqual(['missing-csf-title']);
  });

  it('rejects a primitive export that only exists in a template literal', () => {
    const files = [
      file(
        'design-system/primitives/Chip.tsx',
        'const fake = `\nexport function Chip() { return null; }\n`;\nvoid fake;\nexport function Other() { return null; }',
      ),
      stories(GOOD_STORIES),
      spec(GOOD_SPEC),
    ];
    expect(rules(files)).toEqual(['primitive-export-mismatch']);
  });

  it('accepts a helper .ts that merely mentions a component export in a string', () => {
    const files = [
      ...good(),
      file(
        'design-system/primitives/badge.ts',
        'export const BADGE_DOC = "export function Badge() { return null; }";',
      ),
    ];
    expect(findViolations(files)).toEqual([]);
  });

  it('rejects stories that never render the primitive', () => {
    const body = GOOD_STORIES.replace('const AllVariants = () => <Chip />;', 'const AllVariants = () => null;');
    expect(rules([primitive(), stories(body), spec(GOOD_SPEC)])).toEqual([
      'primitive-not-rendered',
    ]);
  });

  it('rejects a primitive mention that only exists in a string', () => {
    const body = GOOD_STORIES.replace(
      'const AllVariants = () => <Chip />;',
      'const AllVariants = () => null;\nconst doc = "<Chip />";\nvoid doc;',
    );
    expect(rules([primitive(), stories(body), spec(GOOD_SPEC)])).toEqual([
      'primitive-not-rendered',
    ]);
  });

  it('accepts createElement(Name) as rendering the primitive', () => {
    const body = GOOD_STORIES.replace(
      'const AllVariants = () => <Chip />;',
      'const AllVariants = () => createElement(Chip);',
    );
    expect(findViolations([primitive(), stories(body), spec(GOOD_SPEC)])).toEqual([]);
  });

  it('rejects meta component aliased from another primitive', () => {
    const body = GOOD_STORIES.replace(
      "import { Chip } from './Chip';",
      "import { Button as Chip } from './Button';",
    );
    expect(rules([primitive(), stories(body), spec(GOOD_SPEC)])).toEqual([
      'primitive-import-mismatch',
    ]);
  });

  it('rejects meta component imported from a non-sibling module', () => {
    const body = GOOD_STORIES.replace(
      "import { Chip } from './Chip';",
      "import { Chip } from './Other';",
    );
    expect(rules([primitive(), stories(body), spec(GOOD_SPEC)])).toEqual([
      'primitive-import-mismatch',
    ]);
  });

  it('rejects an EXPECTED pin of 1 (decorator canvas alone, empty render)', () => {
    const body = GOOD_SPEC.replaceAll(': 3', ': 1');
    expect(rules([primitive(), stories(GOOD_STORIES), spec(body)])).toEqual([
      'expected-stories-mismatch',
    ]);
  });

  it('rejects a render argument that is only a string containing an arrow', () => {
    const body = GOOD_STORIES.replace(
      'export const Variants = story(AllVariants);',
      "export const Variants = story('=>');",
    );
    expect(rules([primitive(), stories(body), spec(GOOD_SPEC)])).toEqual([
      'invalid-story-render',
      'too-few-stories',
      'expected-stories-mismatch',
    ]);
  });
});

describe('checkDsStories review-round-3 JSX closing tags', () => {
  // The blanker treated </Chip> as a regex start (`<` is a
  // regex-start context) and blanked the rest of the line, so the
  // natural compact story form failed non-story-export x3 +
  // too-few/missing-dark/missing-rtl. Multiline and self-closing
  // forms passed, which is why the real tree never tripped it.
  const header = `
import { story } from '../stories/storyDecorator';
import { Chip } from './Chip';
export default { title: 'Primitives/Chip', component: Chip };
`;

  it('accepts one-line stories rendering children, dark and RTL included', () => {
    const body = `${header}
export const Variants = story(() => <Chip>Hi</Chip>);
export const VariantsDark = story(() => <Chip>Hi</Chip>, 'dark');
export const VariantsDarkRtl = story(() => <Chip>Hi</Chip>, 'dark', 'rtl');
`;
    expect(findViolations([primitive(), stories(body), spec(GOOD_SPEC)])).toEqual([]);
  });

  it('accepts one-line stories in fragment form', () => {
    const body = `${header}
export const Variants = story(() => <><Chip>Hi</Chip></>);
export const VariantsDark = story(() => <><Chip/></>, 'dark');
export const VariantsDarkRtl = story(() => <><Chip>Hi</Chip></>, 'dark', 'rtl');
`;
    expect(findViolations([primitive(), stories(body), spec(GOOD_SPEC)])).toEqual([]);
  });

  it('still rejects a one-line children story set with no dark variant', () => {
    // Positive control: the closing-tag fix must not make the
    // dark/RTL argument checks blind on the same line.
    const body = `${header}
export const Variants = story(() => <Chip>Hi</Chip>);
export const Sizes = story(() => <Chip>Hi</Chip>);
export const VariantsRtl = story(() => <Chip>Hi</Chip>, 'light', 'rtl');
`;
    const names = ['Variants', 'Sizes', 'VariantsRtl'];
    expect(
      rules([primitive(), stories(body), spec(specFor({ Chip: names }))]),
    ).toEqual(['missing-dark-story']);
  });
});

describe('checkDsStories review-round-4 apostrophe JSX text', () => {
  // The blanker leaves <Chip>Don't</Chip> intact (a quote only
  // opens a string where a value can start), but scanBalanced /
  // splitTopLevelParts skipped quoted spans unconditionally:
  // the apostrophe swallowed `t</Chip>, ` up to the opening
  // quote of 'dark', so one-line sets failed non-story-export
  // x3 + too-few/missing-dark/missing-rtl and multiline sets
  // failed story-env-mismatch + missing-dark/missing-rtl.
  const header = `
import { story } from '../stories/storyDecorator';
import { Chip } from './Chip';
export default { title: 'Primitives/Chip', component: Chip };
`;

  it('accepts one-line inline stories rendering apostrophe JSX text, dark and RTL included', () => {
    const body = `${header}
export const Variants = story(() => <Chip>Don't</Chip>);
export const VariantsDark = story(() => <Chip>Don't</Chip>, 'dark');
export const VariantsDarkRtl = story(() => <Chip>Don't</Chip>, 'dark', 'rtl');
`;
    expect(findViolations([primitive(), stories(body), spec(GOOD_SPEC)])).toEqual([]);
  });

  it('accepts multiline inline stories rendering apostrophe JSX text, dark and RTL included', () => {
    const body = `${header}
export const Variants = story(
  () => <Chip>Don't</Chip>,
);
export const VariantsDark = story(
  () => <Chip>Don't</Chip>,
  'dark',
);
export const VariantsDarkRtl = story(
  () => (
    <Chip>Don't show again</Chip>
  ),
  'dark',
  'rtl',
);
`;
    expect(findViolations([primitive(), stories(body), spec(GOOD_SPEC)])).toEqual([]);
  });

  it('still rejects a mislabeled dark story rendering apostrophe JSX text', () => {
    // Positive control: the apostrophe fix must not make the
    // env-argument checks blind — a Dark name baked light on
    // the same inline form still fails story-env-mismatch.
    const body = `${header}
export const Variants = story(() => <Chip>Don't</Chip>);
export const VariantsDark = story(() => <Chip>Don't</Chip>, 'light');
export const VariantsDarkRtl = story(() => <Chip>Don't</Chip>, 'dark', 'rtl');
`;
    expect(rules([primitive(), stories(body), spec(GOOD_SPEC)])).toEqual([
      'story-env-mismatch',
    ]);
  });
});
