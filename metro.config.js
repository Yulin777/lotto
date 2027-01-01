const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Zustand's ESM middleware.mjs uses import.meta.env which breaks Metro's
// non-module web bundle. Redirect zustand middleware imports to the CJS build.
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && moduleName === 'zustand/middleware') {
    return {
      filePath: path.resolve(__dirname, 'node_modules/zustand/middleware.js'),
      type: 'sourceFile',
    };
  }
  return context.resolveRequest(context, moduleName, platform);
};

// Storybook for React Native (DS-4, #212) is dev-only. The package is
// required lazily, only when STORYBOOK_ENABLED=true (`npm run
// storybook`): production Metro never loads it, so the production
// bundle contains no Storybook code and a production install without
// devDependencies still bundles. When enabled, withStorybook swaps
// the app entry (expo-router/entry) for .rnstorybook/index.tsx and
// regenerates .rnstorybook/storybook.requires.ts from main.ts.
if (process.env.STORYBOOK_ENABLED === 'true') {
  process.env.STORYBOOK_DISABLE_TELEMETRY ??= 'true';
  const { withStorybook } = require('@storybook/react-native/withStorybook');
  module.exports = withStorybook(config, {
    enabled: true,
    configPath: path.resolve(__dirname, '.rnstorybook'),
  });
} else {
  module.exports = config;
}
