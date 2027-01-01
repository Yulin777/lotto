import { Text as RNText } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { radius, useTheme } from '@/design-system';
import { story } from '../design-system/stories/storyDecorator';
import { StoryEnvDecorator } from './StoryEnvDecorator';

// No safe-area/gesture mocks: the decorator must not supply those
// providers itself (the entry does), so it renders without them.

function Probe() {
  const theme = useTheme();
  return (
    <RNText testID="probe">
      {JSON.stringify({
        scheme: theme.resolvedScheme,
        direction: theme.direction,
        fontScale: theme.fontScale,
      })}
    </RNText>
  );
}

async function renderCatalog() {
  // A baked dark/RTL story, as the primitives ship them.
  const { render: Render, decorators } = story(Probe, 'dark', 'rtl');
  const Decorator = decorators[0];
  return await render(<StoryEnvDecorator>{Decorator(Render)}</StoryEnvDecorator>);
}

function probe(screen: Awaited<ReturnType<typeof renderCatalog>>) {
  return JSON.parse(screen.getByTestId('probe').props.children);
}

describe('StoryEnvDecorator global toggles (DS-4, #212)', () => {
  it('defaults to the story matrix cell (dark/RTL baked, font 100%)', async () => {
    expect(probe(await renderCatalog())).toEqual({ scheme: 'dark', direction: 'rtl', fontScale: 1 });
  });

  it('Light + LTR chips override the baked cell; Story restores it', async () => {
    const screen = await renderCatalog();
    await fireEvent.press(screen.getByLabelText('Light'));
    await fireEvent.press(screen.getByLabelText('LTR'));
    expect(probe(screen)).toEqual({ scheme: 'light', direction: 'ltr', fontScale: 1 });
    // Two "Story" chips (scheme, direction): restore both.
    for (const chip of screen.getAllByLabelText('Story')) await fireEvent.press(chip);
    expect(probe(screen)).toEqual({ scheme: 'dark', direction: 'rtl', fontScale: 1 });
  });

  it('font-scale chip scales the story type', async () => {
    const screen = await renderCatalog();
    await fireEvent.press(screen.getByLabelText('200%'));
    expect(probe(screen)).toMatchObject({ fontScale: 2 });
    await fireEvent.press(screen.getByLabelText('85%'));
    expect(probe(screen)).toMatchObject({ fontScale: 0.85 });
  });

  it('selected chip reports its selected state to assistive tech', async () => {
    const screen = await renderCatalog();
    expect(screen.getByLabelText('100%').props.accessibilityState).toEqual({ selected: true });
    await fireEvent.press(screen.getByLabelText('Dark'));
    expect(screen.getByLabelText('Dark').props.accessibilityState).toEqual({ selected: true });
  });

  it('chips meet the DS 44pt touch-target floor with the pill radius token', async () => {
    const screen = await renderCatalog();
    for (const label of ['Light', 'RTL', '200%']) {
      const style = Object.assign({}, ...screen.getByLabelText(label).props.style);
      expect(style.minHeight).toBeGreaterThanOrEqual(44);
      expect(style.borderRadius).toBe(radius.pill);
    }
  });
});
