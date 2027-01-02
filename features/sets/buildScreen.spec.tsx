import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';
import { BuildScreen } from './buildScreen';
import { useSetStore } from './setStore';

// The sum-range hint has its own tests (sumRangeHint.spec.tsx) and needs query data.
jest.mock('./components/sumRangeHint', () => ({ SumRangeHint: () => null }));

// The prize card has its own tests (prizeCard.spec.tsx) and needs query data.
jest.mock('@/features/drawDay/components/prizeCard', () => ({ PrizeCard: () => null }));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'Light', Medium: 'Medium', Heavy: 'Heavy' },
  NotificationFeedbackType: { Success: 'Success' },
}));

jest.mock('./quickPick', () => {
  const actual = jest.requireActual('./quickPick');
  return { ...actual, generateQuickPick: jest.fn(actual.generateQuickPick) };
});

jest.mock('expo-crypto', () => ({
  randomUUID: () => 'mock-uuid-' + Math.random().toString(36).slice(2),
  // Quick Pick uses getRandomValues (#66); fill with Web Crypto like the real module.
  getRandomValues: <T extends ArrayBufferView>(arr: T): T => globalThis.crypto.getRandomValues(arr as never) as T,
}));

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), navigate: jest.fn() },
  useRouter: () => ({ push: jest.fn(), navigate: jest.fn() }),
}));

jest.mock('lucide-react-native', () => {
  const { View } = require('react-native');
  return new Proxy(
    {},
    {
      get: (_target, prop) => (props: any) => <View testID={`icon-${String(prop)}`} {...props} />,
    },
  );
});

jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children, ...props }: any) => <View {...props}>{children}</View>,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

jest.mock('@/lib/entitlements', () => ({
  useEntitlements: () => ({
    isPro: true,
    canSaveSet: true,
    setCount: 0,
    setLimit: Infinity,
    canUseSmartPick: true,
    smartPicksRemaining: Infinity,
    allowedTimeRanges: ['all_time', 'last_year', 'last_6_months', 'last_30_days'],
  }),
}));

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getSession: () => Promise.resolve({ data: { session: null } }) },
    from: () => ({
      insert: () => Promise.resolve({ error: null }),
      upsert: () => Promise.resolve({ error: null }),
    }),
  },
}));

describe('BuildScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    // Pin to a non-draw day (Wednesday) so the save button reads 'Save Set'
    jest.setSystemTime(new Date('2026-12-23T10:00:00+02:00'));
    useSetStore.setState({ sets: [], pendingDeletes: [] });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('allows tapping numbers and strong number without crashing and saves a complete set', async () => {
    const { getByLabelText, getAllByLabelText, getByText } = await render(<BuildScreen />);

    for (const n of [1, 7, 14, 21, 28, 35]) {
      // First match is from the 1-37 grid (numbers 1-7 also appear in Strong row)
      await fireEvent.press(getAllByLabelText(new RegExp(`^Number ${n}(,|$)`))[0]);
    }
    // Strong number 4 is the second match for "Number 4"
    const fours = getAllByLabelText(/^Number 4(,|$)/);
    await fireEvent.press(fours[fours.length - 1]);

    expect(getByText('6/6')).toBeTruthy();

    await fireEvent.press(getByLabelText('Save Set'));

    const saved = useSetStore.getState().sets;
    expect(saved).toHaveLength(1);
    expect(saved[0].numbers).toEqual([1, 7, 14, 21, 28, 35]);
    expect(saved[0].strongNumber).toBe(4);
    expect(saved[0].setSize).toBe(6);
    expect(saved[0].source).toBe('manual');
  });

  it('switches set size cleanly and shows combination badge for systematic sets', async () => {
    const { getByText, getByLabelText, getAllByLabelText } = await render(<BuildScreen />);

    await fireEvent.press(getByLabelText(/Set size 8/));
    expect(getByText('0/8')).toBeTruthy();
    expect(getByText(/28 combinations/i)).toBeTruthy();

    await fireEvent.press(getAllByLabelText(/^Number 10(,|$)/)[0]);
    expect(getByText('1/8')).toBeTruthy();
  });

  it('generates one set for two taps in the same tick (#97)', async () => {
    // The disabled state only updates after the handler returns, so a second tap
    // in the same tick used to pass the state check and generate a set the
    // reveal never shows. The guard is the hook's ref, not the state.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { generateQuickPick } = require('./quickPick') as { generateQuickPick: jest.Mock };
    const { getByLabelText } = await render(<BuildScreen />);
    const quickPick = getByLabelText('Quick Pick — generate random numbers');
    generateQuickPick.mockClear();

    await act(async () => {
      await fireEvent.press(quickPick);
      await fireEvent.press(quickPick);
    });

    expect(generateQuickPick).toHaveBeenCalledTimes(1);
  });

  it('renders Quick Pick as disabled while the reveal runs (#97)', async () => {
    const { getByLabelText } = await render(<BuildScreen />);
    const quickPick = () => getByLabelText('Quick Pick — generate random numbers');

    expect(quickPick().props.accessibilityState.disabled).toBe(false);

    await fireEvent.press(quickPick());
    expect(quickPick().props.accessibilityState.disabled).toBe(true);

    await act(() => {
      jest.runAllTimers();
    });
    expect(quickPick().props.accessibilityState.disabled).toBe(false);
  });

  it('cancels in-progress Quick Pick animation cleanly when user taps a number manually', async () => {
    const { getByLabelText, getAllByLabelText, getByText } = await render(<BuildScreen />);

    await fireEvent.press(getByLabelText('Quick Pick — generate random numbers'));
    await act(() => {
      jest.advanceTimersByTime(100);
    });
    await fireEvent.press(getAllByLabelText(/^Number 5(,|$)/)[0]);
    await act(() => {
      jest.runAllTimers();
    });

    await fireEvent.press(getByLabelText('Clear selections'));
    expect(getByText('0/6')).toBeTruthy();
  });

  it('saves a quick-picked set with source quick_pick (#370 review)', async () => {
    // Mutation found reviewing #370: flipping lastAction to 'manual' in
    // useBuildScreen passed the whole spec, because no test saved after a
    // quick pick. The source is what My Sets badges the set with.
    const { getByLabelText } = await render(<BuildScreen />);

    await fireEvent.press(getByLabelText('Quick Pick — generate random numbers'));
    await act(() => {
      jest.runAllTimers();
    });
    await fireEvent.press(getByLabelText('Save Set'));

    const saved = useSetStore.getState().sets;
    expect(saved).toHaveLength(1);
    expect(saved[0].source).toBe('quick_pick');
    expect(saved[0].numbers).toHaveLength(6);
  });
});
