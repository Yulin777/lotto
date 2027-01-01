import type { StorybookConfig } from '@storybook/react-native';

/**
 * Storybook for React Native config (DS-4, #212).
 *
 * Stories are co-located with the primitives they cover
 * (design-system/primitives/*.stories.tsx) and required by the
 * stories-in-definition-of-done gate (scripts/ci/checkDsStories.cjs).
 * Controls/Actions are built into @storybook/react-native v11; the
 * Backgrounds panel is off because each story's decorator paints the
 * DS canvas background itself — a panel background would fight it.
 */
const main: StorybookConfig = {
  stories: ['../design-system/**/*.stories.?(ts|tsx)'],
  features: {
    ondeviceBackgrounds: false,
  },
};

export default main;
