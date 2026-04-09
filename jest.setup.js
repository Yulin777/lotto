require('@react-native-async-storage/async-storage/jest/async-storage-mock');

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
    createAnimatedComponent: (component) => component,
  };
});
