import { useState } from 'react';
import { story } from '../stories/storyDecorator';
import { Button } from './Button';
import { Sheet } from './Sheet';
import { Stack } from './Stack';
import { Text } from './Text';

export default { title: 'Primitives/Sheet', component: Sheet };

/**
 * The bottom cell starts open so the story matrix renders a sheet
 * surface in every scheme/direction cell (DS-7 review: closed
 * cells pin only the open-buttons). Dismiss it to reach the other
 * cells; each is dismissable so the catalog recovers.
 */
const All = () => {
  const [open, setOpen] = useState<'bottom' | 'center' | 'close' | 'scroll' | null>('bottom');
  const close = () => setOpen(null);
  return (
    <Stack gap="md">
      <Button onPress={() => setOpen('bottom')}>Open bottom sheet</Button>
      <Button variant="secondary" onPress={() => setOpen('center')}>
        Open centered sheet
      </Button>
      <Button variant="ghost" onPress={() => setOpen('close')}>
        Open sheet with close button
      </Button>
      <Button variant="ghost" onPress={() => setOpen('scroll')}>
        Open tall scrolling sheet
      </Button>
      <Sheet
        testID="story-bottom-sheet"
        visible={open === 'bottom'}
        onClose={close}
        accessibilityLabel="Bottom sheet"
        gap="sm"
      >
        <Text variant="heading">Bottom sheet</Text>
        <Text tone="secondary">Backdrop press or back dismisses.</Text>
        <Button variant="secondary" onPress={close}>
          Done
        </Button>
      </Sheet>
      <Sheet
        testID="story-center-sheet"
        visible={open === 'center'}
        onClose={close}
        accessibilityLabel="Centered sheet"
        placement="center"
        gap="sm"
      >
        <Text variant="heading">Centered sheet</Text>
        <Text tone="secondary">Inset by spacing.xxl, radius lg.</Text>
        <Button variant="secondary" onPress={close}>
          Done
        </Button>
      </Sheet>
      <Sheet
        testID="story-close-sheet"
        visible={open === 'close'}
        onClose={close}
        accessibilityLabel="Sheet with close button"
        closeLabel="Close"
        dismissOnBackdropPress={false}
        elevated
        gap="sm"
      >
        <Text variant="heading">Close button sheet</Text>
        <Text tone="secondary">Backdrop press does not dismiss; the X does.</Text>
      </Sheet>
      <Sheet
        testID="story-scroll-sheet"
        visible={open === 'scroll'}
        onClose={close}
        accessibilityLabel="Tall scrolling sheet"
        closeLabel="Close"
        maxHeight="80%"
        scroll
        gap="sm"
      >
        <Text variant="heading">Tall scrolling sheet</Text>
        {Array.from({ length: 12 }, (_, i) => (
          <Text key={i} tone="secondary">
            {`Row ${i + 1} of the scrollable content.`}
          </Text>
        ))}
      </Sheet>
    </Stack>
  );
};
export const Placements = story(All);
export const PlacementsDark = story(All, 'dark');
export const PlacementsDarkRtl = story(All, 'dark', 'rtl');
