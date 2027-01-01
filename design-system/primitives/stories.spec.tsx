import { render } from '@testing-library/react-native';
import * as ButtonStories from './Button.stories';
import * as CardStories from './Card.stories';
import * as DividerStories from './Divider.stories';
import * as ScreenStories from './Screen.stories';
import * as SectionLabelStories from './SectionLabel.stories';
import * as StackStories from './Stack.stories';

import * as IconStories from './Icon.stories';
import * as IconButtonStories from './IconButton.stories';
import * as TextStories from './Text.stories';
import * as BadgeStories from './Badge.stories';
import * as ChipStories from './Chip.stories';
import * as EmptyStateStories from './EmptyState.stories';
import * as SkeletonStories from './Skeleton.stories';
import * as SheetStories from './Sheet.stories';
import * as ToggleStories from './Toggle.stories';
import * as SliderTrackStories from './SliderTrack.stories';
import * as SliderStories from './Slider.stories';
import * as RangeSliderStories from './RangeSlider.stories';
import * as ListRowStories from './ListRow.stories';
import * as SwitchRowStories from './SwitchRow.stories';
import * as SegmentedControlStories from './SegmentedControl.stories';

jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return {
    SafeAreaView: ({ children, ...props }: Record<string, unknown>) => (
      <View {...props}>{children as React.ReactNode}</View>
    ),
  };
});

/**
 * Render-smoke for every story export (DS-2 review, #229): stories are
 * not runnable in a catalog until DS-4 (#212), so this spec is what
 * proves each one renders — decorator composition, provider wiring and
 * CSF shape included — instead of failing first in Storybook.
 *
 * Coverage is pinned, not just rendered (#229 round 2): the exact story
 * name set per module and the exact rendered host-node count per story.
 * Dropping a variant/size/state from a story's matrix array shrinks the
 * node count and fails here; adding coverage updates the pin
 * deliberately, in the same diff.
 */
const MODULES = [
  ['Text', TextStories],
  ['Icon', IconStories],
  ['Button', ButtonStories],
  ['IconButton', IconButtonStories],
  ['Card', CardStories],
  ['Stack', StackStories],
  ['Divider', DividerStories],
  ['SectionLabel', SectionLabelStories],
  ['Screen', ScreenStories],
  ['Chip', ChipStories],
  ['Badge', BadgeStories],
  ['EmptyState', EmptyStateStories],
  ['Skeleton', SkeletonStories],
  ['Sheet', SheetStories],
  ['Toggle', ToggleStories],
  ['SliderTrack', SliderTrackStories],
  ['Slider', SliderStories],
  ['RangeSlider', RangeSliderStories],
  ['ListRow', ListRowStories],
  ['SwitchRow', SwitchRowStories],
  ['SegmentedControl', SegmentedControlStories],
] as const;

const EXPECTED: Record<string, Record<string, number>> = {
  Text: {
    Variants: 9,
    VariantsDark: 9,
    VariantsDarkRtl: 9,
    Tones: 9,
    TonesDark: 9,
    TonesDarkRtl: 9,
    AlignLtr: 4,
    AlignRtl: 4,
    AlignDarkRtl: 4,
    Nested: 6,
    NestedDarkRtl: 6,
  },
  Icon: {
    AllSizes: 14,
    AllSizesDark: 14,
    AllTones: 32,
    AllTonesDark: 32,
    AllTonesDarkRtl: 32,
    DirectionalLtr: 10,
    DirectionalRtl: 10,
    DirectionalDarkRtl: 10,
  },
  Button: {
    Variants: 9,
    VariantsDark: 9,
    VariantsDarkRtl: 9,
    Sizes: 7,
    SizesDark: 7,
    AllStates: 25,
    AllStatesDark: 25,
    AllStatesDarkRtl: 25,
    IconSlots: 34,
    IconSlotsRtl: 34,
    IconSlotsDarkRtl: 34,
  },
  IconButton: {
    Variants: 25,
    VariantsDark: 25,
    VariantsDarkRtl: 25,
    Sizes: 19,
    SizesDark: 19,
    AllStates: 33,
    AllStatesDark: 33,
    AllStatesDarkRtl: 33,
    DirectionalLtr: 6,
    DirectionalRtl: 6,
    DirectionalDarkRtl: 6,
  },
  Card: { AllVariants: 7, AllVariantsDark: 7, AllVariantsDarkRtl: 7, BorderToneClip: 6, BorderToneClipDarkRtl: 6, PaddingScale: 10, PaddingScaleDarkRtl: 10 },
  Stack: { GapScale: 23, GapScaleDark: 23, GapScaleRtl: 23, GapScaleDarkRtl: 23, AlignJustify: 63, AlignJustifyDarkRtl: 63 },
  Divider: { Orientations: 13, OrientationsDark: 13, OrientationsDarkRtl: 13 },
  SectionLabel: { WithAction: 13, WithActionDark: 13, WithActionRtl: 13, WithActionDarkRtl: 13 },
  Chip: { States: 29, StatesDark: 29, StatesDarkRtl: 29 },
  Badge: { Tones: 29, TonesDark: 29, TonesDarkRtl: 29 },
  EmptyState: { Variants: 14, VariantsDark: 14, VariantsDarkRtl: 14 },
  Skeleton: { Shapes: 9, ShapesDark: 9, ShapesDarkRtl: 9 },
  Sheet: { Placements: 17, PlacementsDark: 17, PlacementsDarkRtl: 17 },
  Toggle: { States: 14, StatesDark: 14, StatesDarkRtl: 14 },
  SliderTrack: { States: 16, StatesDark: 16, StatesDarkRtl: 16 },
  Slider: { States: 28, StatesDark: 28, StatesDarkRtl: 28 },
  RangeSlider: { States: 40, StatesDark: 40, StatesDarkRtl: 40 },
  ListRow: { States: 37, StatesDark: 37, StatesDarkRtl: 37 },
  SwitchRow: { States: 21, StatesDark: 21, StatesDarkRtl: 21 },
  SegmentedControl: { States: 43, StatesDark: 43, StatesDarkRtl: 43 },
  Screen: { Default: 9, DefaultDark: 9, DefaultDarkRtl: 9, Scroll: 11, ScrollDarkRtl: 11, KeyboardAvoiding: 7, KeyboardAvoidingDark: 7 },
};

interface StoryShape {
  render: React.ComponentType;
  decorators: ((Story: React.ComponentType) => React.ReactElement)[];
}

type JsonNode = { children?: (JsonNode | string)[] | null } | null;
function hostNodeCount(node: JsonNode | JsonNode[]): number {
  if (!node) return 0;
  if (Array.isArray(node)) return node.reduce((sum, child) => sum + hostNodeCount(child), 0);
  const children = (node.children ?? []).filter(
    (child): child is JsonNode => typeof child !== 'string',
  );
  return 1 + hostNodeCount(children);
}

describe('design-system stories render smoke', () => {
  for (const [name, mod] of MODULES) {
    const stories = Object.entries(mod).filter(([key]) => key !== 'default') as [
      string,
      StoryShape,
    ][];
    it(`${name} story set covers the pinned variant/state matrix`, () => {
      expect(stories.map(([key]) => key).sort()).toEqual(Object.keys(EXPECTED[name]).sort());
      for (const [, story] of stories) {
        expect(typeof story.render).toBe('function');
        expect(story.decorators).toHaveLength(1);
      }
    });
    it.each(stories.map(([key, story]) => [key, story] as const))(
      `${name} story %s renders its full matrix`,
      async (key, story) => {
        const Decorator = story.decorators[0];
        const { toJSON, unmount } = await render(Decorator(story.render));
        expect(toJSON()).not.toBeNull();
        expect(hostNodeCount(toJSON() as JsonNode)).toBe(EXPECTED[name][key]);
        await unmount();
      },
    );
  }
});
