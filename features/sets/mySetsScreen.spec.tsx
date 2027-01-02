import React from 'react';
import { render as rtlRender, fireEvent } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@/design-system';
import { MySetsScreen } from './mySetsScreen';
import { useSetStore } from './setStore';
import type { LottoSet } from '../../lib/types';

// The screen's pin and delete writes are mutations, so it needs a query client (#101);
// the delete sheet is the DS Sheet (DS-7), so it also needs the DS ThemeProvider
// the app root supplies.
const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
const render = (ui: React.ReactElement) =>
  rtlRender(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        {ui}
      </ThemeProvider>
    </QueryClientProvider>,
  );

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'Light', Medium: 'Medium' },
}));

jest.mock('expo-crypto', () => ({
  randomUUID: () => 'mock-uuid-' + Math.random().toString(36).slice(2),

  getRandomValues: <T extends ArrayBufferView | null>(array: T) => globalThis.crypto.getRandomValues(array as never) as T,}));

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: () => Promise.resolve({ data: { session: null } }) },
    from: () => ({
      insert: () => Promise.resolve({ error: null }),
      update: () => ({ eq: () => Promise.resolve({ error: null }) }),
      delete: () => ({ eq: () => Promise.resolve({ error: null }) }),
    }),
  },
}));

jest.mock('lucide-react-native', () => {
  const { View } = require('react-native');
  return {
    Star: (props: any) => <View testID="star-icon" {...props} />,
    Pin: (props: any) => <View testID="pin-icon" {...props} />,
    Sparkles: (props: any) => <View testID="sparkles-icon" {...props} />,
    Trash2: (props: any) => <View testID="trash-icon" {...props} />,
    Bookmark: (props: any) => <View testID="bookmark-icon" {...props} />,
    Check: (props: any) => <View testID="check-icon" {...props} />,
    Wifi: (props: any) => <View testID="wifi-icon" {...props} />,
    WifiOff: (props: any) => <View testID="wifioff-icon" {...props} />,
  };
});

jest.mock('./useSyncSets', () => ({
  useSyncSets: () => ({ status: 'idle', sync: jest.fn() }),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: jest.fn() }),
}));

const mockMatches = { isError: false, refetch: jest.fn() };
jest.mock('../reveal/useLatestMatches', () => ({
  useLatestMatches: () => ({
    matchesBySet: new Map(),
    isLoading: false,
    isError: mockMatches.isError,
    refetch: mockMatches.refetch,
  }),
}));

jest.mock('../reveal/components/revealCard', () => ({
  RevealCard: () => null,
}));

jest.mock('../reveal/components/postRevealCard', () => ({
  PostRevealCard: () => null,
}));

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

const mockSet2: LottoSet = {
  ...mockSet,
  id: 'set-2',
  source: 'quick_pick',
  createdAt: '2026-04-05T12:00:00.000Z',
};

beforeEach(() => {
  useSetStore.setState({ sets: [] });
  mockMatches.isError = false;
  mockMatches.refetch.mockClear();
});

describe('MySetsScreen', () => {
  // Sheet subscribes to reduced-motion on mount; keep the read
  // pending (flag unknown = no animation) so this suite stays
  // act()-warning-free (DS-7 review).
  beforeEach(() => {
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockImplementation(() => new Promise<boolean>(() => {}));
    jest
      .spyOn(AccessibilityInfo, 'addEventListener')
      .mockImplementation(() => ({ remove: jest.fn() }) as never);
  });
  afterEach(() => jest.restoreAllMocks());
  it('shows empty state when no sets exist', async () => {
    const { getByText } = await render(<MySetsScreen />);
    expect(getByText('No sets yet')).toBeTruthy();
  });

  it('shows matches load error with retry that refetches (#64)', async () => {
    mockMatches.isError = true;
    const { getByTestId, getByLabelText } = await render(<MySetsScreen />);
    expect(getByTestId('load-error-retry')).toBeTruthy();
    await fireEvent.press(getByLabelText('Try again'));
    expect(mockMatches.refetch).toHaveBeenCalledTimes(1);
  });

  it('renders set cards when sets exist', async () => {
    useSetStore.setState({ sets: [mockSet] });
    const { getByText } = await render(<MySetsScreen />);
    expect(getByText('Manual')).toBeTruthy();
    expect(getByText('Apr 6, 2026')).toBeTruthy();
  });

  it('shows count badge when sets exist', async () => {
    useSetStore.setState({ sets: [mockSet, mockSet2] });
    const { getByText } = await render(<MySetsScreen />);
    expect(getByText('2 saved')).toBeTruthy();
  });

  it('toggles pin on context menu pin action', async () => {
    useSetStore.setState({ sets: [mockSet] });
    const { getByA11yHint, getByText } = await render(<MySetsScreen />);
    await fireEvent(getByA11yHint('Long press for options'), 'longPress');
    await fireEvent.press(getByText('Pin to top'));
    expect(useSetStore.getState().sets[0].isPinned).toBe(true);
  });

  it('opens delete confirmation on context menu delete action', async () => {
    useSetStore.setState({ sets: [mockSet] });
    const { getByA11yHint, getByText } = await render(<MySetsScreen />);
    await fireEvent(getByA11yHint('Long press for options'), 'longPress');
    await fireEvent.press(getByText('Delete'));
    expect(getByText('Delete this set?')).toBeTruthy();
  });

  it('removes set on delete confirmation', async () => {
    useSetStore.setState({ sets: [mockSet] });
    const { getByA11yHint, getAllByText } = await render(<MySetsScreen />);
    await fireEvent(getByA11yHint('Long press for options'), 'longPress');
    // First "Delete" is in context menu, second appears in confirmation sheet
    const deleteButtons = getAllByText('Delete');
    await fireEvent.press(deleteButtons[0]); // context menu delete
    // Now confirmation sheet is showing
    await fireEvent.press(getAllByText('Delete')[0]); // confirm delete
    expect(useSetStore.getState().sets).toHaveLength(0);
  });

  it('cancels delete confirmation without removing', async () => {
    useSetStore.setState({ sets: [mockSet] });
    const { getByA11yHint, getByText, getAllByText } = await render(<MySetsScreen />);
    await fireEvent(getByA11yHint('Long press for options'), 'longPress');
    await fireEvent.press(getAllByText('Delete')[0]); // open confirmation
    await fireEvent.press(getByText('Cancel'));
    expect(useSetStore.getState().sets).toHaveLength(1);
  });
});
