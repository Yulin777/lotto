const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Apply NativeWind first so its resolver is in the chain
const nwConfig = withNativeWind(config, { input: './global.css' });

// Zustand's ESM middleware.mjs uses import.meta.env which breaks Metro's
// non-module web bundle. Redirect zustand middleware imports to the CJS build.
const nwResolveRequest = nwConfig.resolver.resolveRequest;
nwConfig.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && moduleName === 'zustand/middleware') {
    return {
      filePath: path.resolve(__dirname, 'node_modules/zustand/middleware.js'),
      type: 'sourceFile',
    };
  }
  if (nwResolveRequest) {
    return nwResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = nwConfig;
