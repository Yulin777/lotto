/**
 * Positive controls for the stories-in-definition-of-done gate
 * (DS-4, #212): every rule is proven against a fixture that must
 * fail, plus the real tree must pass. A guard that cannot fail is
 * not a guard.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { findViolations, collectFiles } = require('./checkDsStories.cjs');

const file = (path: string, content: string) => ({ path, content });
const primitive = file('design-system/primitives/Chip.tsx', 'export function Chip() { return null; }');
const stories = (body: string) => file('design-system/primitives/Chip.stories.tsx', body);
const spec = (body: string) => file('design-system/primitives/stories.spec.tsx', body);
const GOOD_STORIES = `
export default { title: 'Primitives/Chip', component: Chip };
export const Variants = story(AllVariants);
export const VariantsDark = story(AllVariants, 'dark');
export const VariantsDarkRtl = story(AllVariants, 'dark', 'rtl');
`;
const GOOD_SPEC = "import * as ChipStories from './Chip.stories';";

function rules(files: { path: string; content: string }[]) {
  return findViolations(files).map((v: { rule: string }) => v.rule);
}

describe('checkDsStories', () => {
  it('accepts a primitive with dark/RTL stories registered in the render smoke', () => {
    expect(findViolations([primitive, stories(GOOD_STORIES), spec(GOOD_SPEC)])).toEqual([]);
  });

  it('rejects a primitive with no stories file (definition of done)', () => {
    expect(rules([primitive, spec(GOOD_SPEC)])).toEqual(['missing-stories']);
  });

  it('rejects stories without a CSF title', () => {
    const noTitle = GOOD_STORIES.replace("title: 'Primitives/Chip', ", '');
    expect(rules([primitive, stories(noTitle), spec(GOOD_SPEC)])).toEqual(['missing-csf-title']);
  });

  it('rejects a story set with no dark variant', () => {
    const lightOnly = `
export default { title: 'Primitives/Chip' };
export const Variants = story(AllVariants);
export const VariantsRtl = story(AllVariants, 'light', 'rtl');
export const Sizes = story(AllSizes);
`;
    expect(rules([primitive, stories(lightOnly), spec(GOOD_SPEC)])).toEqual(['missing-dark-story']);
  });

  it('rejects a story set with no RTL variant', () => {
    const ltrOnly = `
export default { title: 'Primitives/Chip' };
export const Variants = story(AllVariants);
export const VariantsDark = story(AllVariants, 'dark');
export const Sizes = story(AllSizes);
`;
    expect(rules([primitive, stories(ltrOnly), spec(GOOD_SPEC)])).toEqual(['missing-rtl-story']);
  });

  it('rejects a token single story', () => {
    const single = `
export default { title: 'Primitives/Chip' };
export const VariantsDarkRtl = story(AllVariants, 'dark', 'rtl');
`;
    expect(rules([primitive, stories(single), spec(GOOD_SPEC)])).toEqual(['too-few-stories']);
  });

  it('rejects stories not registered in the render-smoke spec', () => {
    expect(rules([primitive, stories(GOOD_STORIES), spec('')])).toEqual([
      'missing-render-smoke-registration',
    ]);
  });

  it('rejects orphan stories whose primitive is gone', () => {
    const files = [
      file('design-system/primitives/Text.tsx', 'export function Text() { return null; }'),
      file('design-system/primitives/Text.stories.tsx', GOOD_STORIES),
      stories(GOOD_STORIES),
      spec("import * as TextStories from './Text.stories';"),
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
