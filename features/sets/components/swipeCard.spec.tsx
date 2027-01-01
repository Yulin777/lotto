import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';
import { SwipeCard } from './swipeCard';
import type { FilteredSet } from '../types';

jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'Success' },
}));

jest.mock('lucide-react-native', () => {
  const { View } = require('react-native');
  return {
    Sparkles: (props: any) => <View testID="sparkles-icon" {...props} />,
  };
});

// Capture the pan gesture handlers so tests can simulate swipes.
const mockPanHandlers: { onUpdate?: (e: any) => void; onEnd?: (e: any) => void } = {};
jest.mock('react-native-gesture-handler', () => {
  const { View } = require('react-native');
  const chain: any = {
    activeOffsetX: () => chain,
    onUpdate: (fn: any) => {
      mockPanHandlers.onUpdate = fn;
      return chain;
    },
    onEnd: (fn: any) => {
      mockPanHandlers.onEnd = fn;
      return chain;
    },
  };
  return {
    Gesture: { Pan: () => chain },
    GestureDetector: ({ children }: any) => <View testID="gesture-detector">{children}</View>,
  };
});

// Local reanimated mock: shared values are stable objects, and withTiming
// records its completion callback so tests can finish animations on demand.
const mockReduceMotion = { value: false };
const mockTimings: { to: number; cb?: (finished: boolean) => void }[] = [];
jest.mock('react-native-reanimated', () => {
  const ReactLib = require('react');
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (c: any) => c },
    useSharedValue: (initial: any) => ReactLib.useRef({ value: initial }).current,
    useAnimatedStyle: (fn: any) => fn(),
    withTiming: (to: number, _config?: any, cb?: (finished: boolean) => void) => {
      mockTimings.push({ to, cb });
      return to;
    },
    withDelay: (_d: number, a: any) => a,
    withSequence: (...v: any[]) => v[v.length - 1],
    runOnJS: (fn: any) => fn,
    useReducedMotion: () => mockReduceMotion.value,
    Easing: {
      cubic: (v: number) => v,
      out: (f: any) => f,
      in: (f: any) => f,
    },
  };
});

const mockSet: FilteredSet = {
  numbers: [3, 11, 19, 24, 30, 37],
  strongNumber: 6,
  appliedFilters: 4,
};

async function renderCard(overrides: Partial<React.ComponentProps<typeof SwipeCard>> = {}) {
  const onSave = jest.fn();
  const onDismiss = jest.fn();
  const utils = await render(
    <SwipeCard
      set={mockSet}
      index={0}
      total={5}
      onSave={onSave}
      onDismiss={onDismiss}
      {...overrides}
    />,
  );
  return { ...utils, onSave, onDismiss };
}

async function layoutCard(utils: Awaited<ReturnType<typeof render>>, height: number) {
  const outer = utils.UNSAFE_root.findAll(
    (node: any) => typeof node.props?.onLayout === 'function',
  )[0];
  await act(async () => {
    await fireEvent(outer, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 320, height } } });
  });
}

async function finishLastTiming() {
  const last = mockTimings[mockTimings.length - 1];
  await act(() => {
    last.cb?.(true);
  });
  return last;
}

beforeEach(() => {
  mockTimings.length = 0;
  mockReduceMotion.value = false;
  mockPanHandlers.onUpdate = undefined;
  mockPanHandlers.onEnd = undefined;
});

describe('SwipeCard', () => {
  it('renders index, filter count, numbers, strong number, and swipe labels', async () => {
    const { getByText } = await renderCard();

    expect(getByText('1 / 5')).toBeTruthy();
    expect(getByText('4 filters')).toBeTruthy();
    for (const n of mockSet.numbers) {
      expect(getByText(String(n))).toBeTruthy();
    }
    expect(getByText('6')).toBeTruthy();
    expect(getByText('Save')).toBeTruthy();
    expect(getByText('Dismiss')).toBeTruthy();
  });

  it('accepts canSave={false} without error', async () => {
    const { getByText } = await renderCard({ index: 2, canSave: false });

    expect(getByText('3 / 5')).toBeTruthy();
  });

  it('keeps the Save/Dismiss action row left-to-right so labels match swipe directions', async () => {
    const { getByText } = await renderCard();
    let node: any = getByText('Save').parent;
    let found = false;
    while (node) {
      const style = node.props?.style;
      const flat = Array.isArray(style) ? Object.assign({}, ...style.filter(Boolean)) : style;
      if (flat?.direction === 'ltr') {
        found = true;
        break;
      }
      node = node.parent;
    }
    expect(found).toBe(true);
  });

  it('slides off-screen, then collapses before calling onSave on a right swipe', async () => {
    const utils = await renderCard();
    await layoutCard(utils, 120);
    mockTimings.length = 0;

    await act(() => {
      mockPanHandlers.onEnd?.({ translationX: 140 });
    });
    expect(mockTimings[0].to).toBeGreaterThan(0);
    expect(utils.onSave).not.toHaveBeenCalled();

    // Slide-off finished: collapse starts, onSave is deferred.
    await finishLastTiming();
    expect(utils.onSave).not.toHaveBeenCalled();
    expect(mockTimings[mockTimings.length - 1].to).toBe(0);

    // Collapse finished: now the card is removed from the list.
    await finishLastTiming();
    expect(utils.onSave).toHaveBeenCalledTimes(1);
    expect(utils.onDismiss).not.toHaveBeenCalled();
  });

  it('slides off-screen, then collapses before calling onDismiss on a left swipe', async () => {
    const utils = await renderCard();
    await layoutCard(utils, 120);
    mockTimings.length = 0;

    await act(() => {
      mockPanHandlers.onEnd?.({ translationX: -140 });
    });
    expect(mockTimings[0].to).toBeLessThan(0);

    await finishLastTiming();
    expect(utils.onDismiss).not.toHaveBeenCalled();

    await finishLastTiming();
    expect(utils.onDismiss).toHaveBeenCalledTimes(1);
    expect(utils.onSave).not.toHaveBeenCalled();
  });

  it('ignores further swipes once the card has been dismissed', async () => {
    const utils = await renderCard();
    await layoutCard(utils, 120);
    mockTimings.length = 0;

    await act(() => {
      mockPanHandlers.onEnd?.({ translationX: 140 });
    });
    const countAfterFirst = mockTimings.length;
    await act(() => {
      mockPanHandlers.onEnd?.({ translationX: -140 });
      mockPanHandlers.onUpdate?.({ translationX: -50 });
    });
    expect(mockTimings.length).toBe(countAfterFirst);

    await finishLastTiming();
    await finishLastTiming();
    expect(utils.onSave).toHaveBeenCalledTimes(1);
    expect(utils.onDismiss).not.toHaveBeenCalled();
  });

  it('calls onSave immediately after the slide-off when the height was not measured', async () => {
    const utils = await renderCard();
    mockTimings.length = 0;

    await act(() => {
      mockPanHandlers.onEnd?.({ translationX: 140 });
    });
    await finishLastTiming();
    expect(utils.onSave).toHaveBeenCalledTimes(1);
  });

  it('calls onDismiss immediately after the slide-off when reduce motion is enabled', async () => {
    mockReduceMotion.value = true;
    const utils = await renderCard();
    await layoutCard(utils, 120);
    mockTimings.length = 0;

    await act(() => {
      mockPanHandlers.onEnd?.({ translationX: -140 });
    });
    await finishLastTiming();
    expect(utils.onDismiss).toHaveBeenCalledTimes(1);
  });

  it('springs back without dismissing when the swipe is below the threshold', async () => {
    const utils = await renderCard();
    await layoutCard(utils, 120);
    mockTimings.length = 0;

    await act(() => {
      mockPanHandlers.onEnd?.({ translationX: 30 });
    });
    expect(mockTimings[0].to).toBe(0);
    await finishLastTiming();
    expect(mockTimings.length).toBe(1);
    expect(utils.onSave).not.toHaveBeenCalled();
    expect(utils.onDismiss).not.toHaveBeenCalled();
  });

  describe('filter counter details', () => {
    const config = {
      frequencyBias: null,
      overduePriority: null,
      pairSynergy: true,
      oddEvenRatio: '3:3' as const,
      highLowBalance: null,
      sumRange: { enabled: true, min: 100, max: 130 },
      primeBias: false,
      whitelist: [],
      blacklist: [],
      maxConsecutive: null,
      avoidPastWinners: false,
    };

    it('shows the applied filters when the counter is pressed and hides them on a second press', async () => {
      const utils = await renderCard({ filterConfig: config });
      expect(utils.queryByTestId('swipe-card-filters')).toBeNull();

      await fireEvent.press(utils.getByText('4 filters'));
      expect(utils.getByTestId('swipe-card-filters')).toBeTruthy();
      expect(utils.getByText('Common Pairs')).toBeTruthy();
      expect(utils.getByText(/Odd \/ Even Ratio/)).toBeTruthy();
      expect(utils.getByText(/Sum Range/)).toBeTruthy();
      expect(utils.onSave).not.toHaveBeenCalled();
      expect(utils.onDismiss).not.toHaveBeenCalled();

      await fireEvent.press(utils.getByText('4 filters'));
      expect(utils.queryByTestId('swipe-card-filters')).toBeNull();
    });

    it('leaves the counter non-interactive when no filter details are available', async () => {
      const utils = await renderCard();
      await fireEvent.press(utils.getByText('4 filters'));
      expect(utils.queryByTestId('swipe-card-filters')).toBeNull();
      expect(utils.queryByRole('button', { name: '4 filters' })).toBeNull();
    });
  });
});
