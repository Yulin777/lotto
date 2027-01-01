import { Text as RNText } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { useTheme } from '@/design-system';
import { story } from '../design-system/stories/storyDecorator';
import { StoryEnvDecorator } from './StoryEnvDecorator';

jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return {
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) => <View>{children}</View>,
    SafeAreaView: ({ children, ...props }: Record<string, unknown>) => (
      <View {...props}>{children as React.ReactNode}</View>
    ),
  };
});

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

function renderCatalog() {
  // A baked dark/RTL story, as the primitives ship them.
  const { render: Render, decorators } = story(Probe, 'dark', 'rtl');
  const Decorator = decorators[0];
  return render(<StoryEnvDecorator>{Decorator(Render)}</StoryEnvDecorator>);
}

function probe(screen: ReturnType<typeof renderCatalog>) {
  return JSON.parse(screen.getByTestId('probe').props.children);
}

describe('StoryEnvDecorator global toggles (DS-4, #212)', () => {
  it('defaults to the story matrix cell (dark/RTL baked, font 100%)', () => {
    expect(probe(renderCatalog())).toEqual({ scheme: 'dark', direction: 'rtl', fontScale: 1 });
  });

  it('Light + LTR chips override the baked cell; Story restores it', () => {
    const screen = renderCatalog();
    fireEvent.press(screen.getByLabelText('Light'));
    fireEvent.press(screen.getByLabelText('LTR'));
    expect(probe(screen)).toEqual({ scheme: 'light', direction: 'ltr', fontScale: 1 });
    // Two "Story" chips (scheme, direction): restore both.
    for (const chip of screen.getAllByLabelText('Story')) fireEvent.press(chip);
    expect(probe(screen)).toEqual({ scheme: 'dark', direction: 'rtl', fontScale: 1 });
  });

  it('font-scale chip scales the story type', () => {
    const screen = renderCatalog();
    fireEvent.press(screen.getByLabelText('200%'));
    expect(probe(screen)).toMatchObject({ fontScale: 2 });
    fireEvent.press(screen.getByLabelText('85%'));
    expect(probe(screen)).toMatchObject({ fontScale: 0.85 });
  });

  it('selected chip reports its selected state to assistive tech', () => {
    const screen = renderCatalog();
    expect(screen.getByLabelText('100%').props.accessibilityState).toEqual({ selected: true });
    fireEvent.press(screen.getByLabelText('Dark'));
    expect(screen.getByLabelText('Dark').props.accessibilityState).toEqual({ selected: true });
  });
});
