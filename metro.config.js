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
// storybook`) AND NODE_ENV is not production: a stray flag in a
// production/EAS environment is ignored (with a warning) instead of
// swapping the shipped entry for the catalog. Production Metro never
// loads the package, so the production bundle contains no Storybook
// code and a production install without devDependencies still
// bundles. When enabled, withStorybook swaps the app entry
// (expo-router/entry) for .rnstorybook/index.tsx and regenerates
// .rnstorybook/storybook.requires.ts from main.ts.
if (process.env.STORYBOOK_ENABLED === 'true' && process.env.NODE_ENV !== 'production') {
  process.env.STORYBOOK_DISABLE_TELEMETRY ??= 'true';
  // withStorybook otherwise starts an unauthenticated channel server
  // on :7007 bound to all interfaces, serving the story index. The
  // on-device UI does not use it (no websocket host is generated),
  // so it is pure unused surface: keep it off.
  process.env.STORYBOOK_SERVER ??= 'false';
  const { withStorybook } = require('@storybook/react-native/withStorybook');
  module.exports = withStorybook(config, {
    enabled: true,
    configPath: path.resolve(__dirname, '.rnstorybook'),
  });
} else {
  if (process.env.STORYBOOK_ENABLED === 'true') {
    console.warn('[storybook] STORYBOOK_ENABLED ignored: NODE_ENV=production');
  }
  module.exports = config;
}
