import React from 'react';
import { render } from '@testing-library/react-native';
import { en } from '@/locales/en';
import { he } from '@/locales/he';
import { FrequencyHeatmap } from '@/features/analytics/components/frequencyHeatmap';
import { TimeRangeSelector } from '@/features/analytics/components/timeRangeSelector';
import { PRO_TIME_RANGES } from '@/features/analytics/types';
import { PrizeCard } from '@/features/drawDay/components/prizeCard';
import { formatJackpotFull } from '@/lib/jackpotFormat';
import { useUIStore } from '@/features/ui/uiStore';

let mockIsPro = false;
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/entitlements', () => ({ useEntitlements: () => ({ isPro: mockIsPro }) }));
jest.mock('@/features/results/useJackpot', () => ({
  useJackpot: () => ({ jackpot: 5_000_000, doubleJackpot: 10_000_000, drawNumber: 4000, displayDate: null }),
}));
jest.mock('@/features/results/useDraws', () => ({
  useDraws: () => ({ latestDraw: { drawNumber: 3999, date: '2026-12-29' } }),
}));
jest.mock('@/features/drawDay/useDrawDayState', () => ({
  ...jest.requireActual('@/features/drawDay/useDrawDayState'),
  useDrawDayState: () => ({ phase: 'countdown', bannerText: 'Draw in 11h 20m' }),
}));
jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native');
  return { LinearGradient: (props: any) => <View {...props} /> };
});

// lucide icons render a react-native-svg root; count those.
function countLockIcons(node: any): number {
  if (!node || typeof node !== 'object') return 0;
  if (Array.isArray(node)) return node.reduce((a, c) => a + countLockIcons(c), 0);
  const own = node.type === 'RNSVGSvgView' ? 1 : 0;
  return own + countLockIcons(node.children ?? []);
}

const flat = (style: unknown): Record<string, unknown> =>
  Object.assign({}, ...[style].flat(Infinity).filter(Boolean));

describe('settled UI decisions', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2027-01-02T16:00:00Z')); // Saturday draw day
    useUIStore.setState({ language: 'en' });
  });
  afterEach(() => jest.useRealTimers());

  it('prize amounts render in full, not compact', async () => {
    expect(formatJackpotFull(5_000_000, 'en')).toBe('₪5,000,000');
    expect(formatJackpotFull(5_000_000, 'he')).toBe('5,000,000 ₪');
    const { getByLabelText, getByTestId } = await render(<PrizeCard />);
    expect(getByLabelText('₪5,000,000')).toBeTruthy();
    expect(getByTestId('prize-card-double').props.children).toBe('Double Lotto up to ₪10,000,000');
  });

  it('no locale contains the removed gambler\'s-fallacy tooltip sentence', () => {
    for (const dict of [en, he] as Record<string, string>[]) {
      for (const value of Object.values(dict)) {
        expect(value.toLowerCase()).not.toContain("gambler's fallacy");
        expect(value).not.toContain('כשל המהמר');
        expect(value).not.toContain('catch up');
      }
    }
  });

  it('the "1–37" heatmap label is gone', async () => {
    const data = { frequencies: Object.fromEntries(Array.from({ length: 37 }, (_, i) => [i + 1, i])), totalDraws: 50 };
    const { queryByText } = await render(<FrequencyHeatmap data={data} onNumberPress={() => {}} />);
    expect(queryByText('1–37')).toBeNull();
    expect(queryByText('1-37')).toBeNull();
  });

  it('ticket notches have no border', async () => {
    const { getByTestId } = await render(<PrizeCard />);
    const card = getByTestId('prize-card');
    const circles = card.queryAll(
      (n: any) => typeof n.type === 'string' && flat(n.props.style).borderRadius === 9 && flat(n.props.style).position === 'absolute',
    );
    const notches = circles.filter((n: any) => flat(n.props.style).width === 18);
    expect(notches.length).toBe(2);
    for (const n of notches) {
      const s = flat(n.props.style);
      expect(s.borderWidth ?? 0).toBe(0);
      expect(s.borderColor).toBeUndefined();
    }
  });

  it('Pro chips show the lock when Pro is off', async () => {
    mockIsPro = false;
    const tree = (await render(<TimeRangeSelector value="last_6_months" onChange={() => {}} />)).toJSON();
    expect(countLockIcons(tree)).toBe(PRO_TIME_RANGES.length);
  });
});
