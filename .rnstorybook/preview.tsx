import type { Preview } from '@storybook/react-native';
import { StoryEnvDecorator } from './StoryEnvDecorator';

/**
 * Global decorators (DS-4, #212): every story gets the scheme /
 * direction / font-scale toggles. SafeAreaProvider and
 * GestureHandlerRootView come from the entry (index.tsx), which
 * wraps the whole Storybook UI. See StoryEnvDecorator.
 */
const preview: Preview = {
  decorators: [
    (Story) => (
      <StoryEnvDecorator>
        <Story />
      </StoryEnvDecorator>
    ),
  ],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
};

export default preview;
