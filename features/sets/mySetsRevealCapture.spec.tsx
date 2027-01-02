import React from 'react';
import { render as rtlRender, fireEvent } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@/design-system';
import { MySetsScreen } from './mySetsScreen';
import { useSetStore } from './setStore';
import type { LottoSet, Match } from '../../lib/types';

// #320: a failed mark-revealed write is invisible to the user (the reveal still
// closes), so it must reach telemetry instead of only console.warn.
const mockCaptureError = jest.fn();
const mockUpdateError = { message: 'update denied', code: '42501' };

jest.mock('@/lib/telemetry', () => ({
  telemetry: { captureError: (...args: unknown[]) => mockCaptureError(...args) },
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'Light', Medium: 'Medium' },
}));

jest.mock('expo-crypto', () => ({
  randomUUID: () => 'mock-uuid',
  getRandomValues: <T extends ArrayBufferView | null>(array: T) =>
    globalThis.crypto.getRandomValues(array as never) as T,
}));

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: () => Promise.resolve({ data: { session: null } }) },
    from: () => ({
      insert: () => Promise.resolve({ error: null }),
      update: () => ({ eq: () => Promise.resolve({ error: mockUpdateError }) }),
      delete: () => ({ eq: () => Promise.resolve({ error: null }) }),
    }),
  },
}));

jest.mock('./useSyncSets', () => ({
  useSyncSets: () => ({ status: 'idle', sync: jest.fn() }),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: jest.fn() }),
}));

const mockMatch: Match = {
  id: 'match-1',
  setId: 'set-1',
  drawNumber: 4000,
  matchedNumbers: [1, 7],
  strongMatched: false,
  bestMatchCount: 2,
  bestCombination: null,
  percentile: 50,
  revealed: false,
  createdAt: '2026-04-06T12:00:00.000Z',
};

jest.mock('../reveal/useLatestMatches', () => ({
  useLatestMatches: () => ({
    matchesBySet: new Map([['set-1', mockMatch]]),
    isLoading: false,
    refetch: jest.fn(),
  }),
}));

jest.mock('../reveal/components/revealCard', () => {
  const { Pressable: MockPressable, Text: MockText } = jest.requireActual('react-native');
  return {
    RevealCard: ({ onComplete }: { onComplete: (setId: string, matchId: string) => void }) => (
      <MockPressable testID="finish-reveal" onPress={() => onComplete('set-1', 'match-1')}>
        <MockText>finish</MockText>
      </MockPressable>
    ),
  };
});

const mockSet: LottoSet = {
  id: 'set-1',
  userId: 'user-1',
  numbers: [1, 7, 14, 21, 28, 35],
  strongNumber: 3,
  setSize: 6,
  isDoubleLotto: false,
  isPinned: false,
  source: 'manual',
  filterConfig: null,
  createdAt: '2026-04-06T12:00:00.000Z',
};

const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
const render = (ui: React.ReactElement) =>
  rtlRender(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        {ui}
      </ThemeProvider>
    </QueryClientProvider>,
  );

describe('MySetsScreen mark-revealed failure (#320)', () => {
  beforeEach(() => {
    mockCaptureError.mockClear();
    useSetStore.setState({ sets: [mockSet] });
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockImplementation(() => new Promise<boolean>(() => {}));
    jest
      .spyOn(AccessibilityInfo, 'addEventListener')
      .mockImplementation(() => ({ remove: jest.fn() }) as never);
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('captures the error to telemetry when marking revealed fails', async () => {
    const { getByTestId } = await render(<MySetsScreen />);
    await fireEvent.press(getByTestId('pre-reveal-card'));
    await fireEvent.press(getByTestId('finish-reveal'));
    expect(mockCaptureError).toHaveBeenCalledWith(expect.any(Error), {
      tags: { mutation: 'markMatchRevealed', code: '42501' },
    });
    expect((mockCaptureError.mock.calls[0][0] as Error).message).toBe('update denied');
  });
});
