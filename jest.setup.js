require('@react-native-async-storage/async-storage/jest/async-storage-mock');

// NetInfo has no native module under jest; the library ships the mock. Specs that need
// to drive connectivity re-mock it in the file (#254).
jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock.js'),
);

// Mock react-native-worklets to prevent native module initialization errors
jest.mock('react-native-worklets', () => ({
  createWorklet: jest.fn(),
  createSharedValue: jest.fn(),
}));

// Mock react-native-reanimated
jest.mock('react-native-reanimated', () => {
  const View = require('react-native').View;
  return {
    __esModule: true,
    default: {
      createAnimatedComponent: (component) => component,
      View,
    },
    useAnimatedStyle: (fn) => fn(),
    useSharedValue: (initial) => ({ value: initial }),
    withSpring: (toValue) => toValue,
    withTiming: (toValue) => toValue,
    withDelay: (_delay, animation) => animation,
    withRepeat: (animation) => animation,
    withSequence: (...values) => values[values.length - 1],
    cancelAnimation: jest.fn(),
    Easing: {
      linear: (v) => v,
      ease: (v) => v,
      quad: (v) => v,
      in: () => (v) => v,
      out: () => (v) => v,
      inOut: () => (v) => v,
      back: () => (v) => v,
    },
    useReducedMotion: () => false,
    interpolateColor: (_v, _input, output) => output[0],
    createAnimatedComponent: (component) => component,
  };
});

// Mock react-native-gesture-handler v3 to avoid native UI runtime binding errors in Jest
jest.mock('react-native-gesture-handler', () => {
  const { View } = require('react-native');
  const createChainableGesture = () => {
    const chain = {
      enabled: () => chain,
      minDistance: () => chain,
      activeOffsetX: () => chain,
      activeOffsetY: () => chain,
      failOffsetX: () => chain,
      failOffsetY: () => chain,
      hitSlop: () => chain,
      onBegin: () => chain,
      onStart: () => chain,
      onUpdate: () => chain,
      onEnd: () => chain,
      onFinalize: () => chain,
    };
    return chain;
  };
  return {
    GestureHandlerRootView: View,
    GestureDetector: ({ children }) => children,
    Gesture: {
      Pan: createChainableGesture,
      Tap: createChainableGesture,
      Simultaneous: (...gestures) => gestures,
      Race: (...gestures) => gestures,
    },
  };
});

// The app starts in Hebrew for a new install (#72). The specs assert English
// strings unless they ask for Hebrew, so every test starts from English and a test
// that wants another language sets it itself.
//
// Required unconditionally: a catch here used to hide a store that failed to load. The
// per-test reset lives in jest.setupAfterEnv.js, because this file runs before the test
// framework exists (#72 review).
const { useUIStore } = require('@/features/ui/uiStore');
useUIStore.setState({ language: 'en' });
