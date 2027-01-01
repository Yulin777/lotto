import { Text as RNText } from 'react-native';
import { render } from '@testing-library/react-native';
import { useTheme } from '../theme/ThemeProvider';
import { StoryEnvProvider, story, type StoryEnv } from './storyDecorator';

function Probe() {
  const theme = useTheme();
  return (
    <RNText testID="probe">
      {JSON.stringify({
        scheme: theme.resolvedScheme,
        direction: theme.direction,
        fontScale: theme.fontScale,
        bodyFontSize: theme.typography.body.fontSize,
      })}
    </RNText>
  );
}

async function renderStory(env?: StoryEnv) {
  const { render: Render, decorators } = story(Probe, 'dark', 'rtl');
  const Decorator = decorators[0];
  const element = Decorator(Render);
  return await render(env ? <StoryEnvProvider value={env}>{element}</StoryEnvProvider> : element);
}

describe('storyDecorator StoryEnv override (DS-4, #212)', () => {
  it('baked dark/RTL matrix cell wins with no provider (Jest render-smoke)', async () => {
    const { getByTestId } = await renderStory();
    expect(JSON.parse(getByTestId('probe').props.children)).toEqual({
      scheme: 'dark',
      direction: 'rtl',
      fontScale: 1,
      bodyFontSize: 15,
    });
  });

  it('global decorator overrides scheme, direction and font scale', async () => {
    const { getByTestId } = await renderStory({ scheme: 'light', direction: 'ltr', fontScale: 2 });
    expect(JSON.parse(getByTestId('probe').props.children)).toEqual({
      scheme: 'light',
      direction: 'ltr',
      fontScale: 2,
      bodyFontSize: 30,
    });
  });

  it('partial override leaves the other baked values alone', async () => {
    const { getByTestId } = await renderStory({ fontScale: 1.3 });
    expect(JSON.parse(getByTestId('probe').props.children)).toMatchObject({
      scheme: 'dark',
      direction: 'rtl',
      fontScale: 1.3,
    });
  });
});
