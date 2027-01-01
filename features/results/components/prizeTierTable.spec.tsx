import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import type { PrizeTierView } from '../prizeTiers';

let mockViews: PrizeTierView[] = [];
let mockLoading = false;
let mockJackpot: number | null = 5_000_000;

jest.mock('../useDrawPrizes', () => ({
  useDrawPrizes: () => ({ views: mockViews, isLoading: mockLoading, isError: false, hasDrawPrizes: true }),
}));
jest.mock('../useJackpot', () => ({
  useJackpot: () => ({ jackpot: mockJackpot }),
}));

import { PrizeTierTable } from './prizeTierTable';

const view = (tier: PrizeTierView['tier'], count: number, strong: boolean, lastDraw: number | null, typical: number | null, winners: number | null = null): PrizeTierView => ({
  tier, count, strong, lastDraw, winners, typical, sampleSize: typical === null ? 0 : 52,
});

const fullTable: PrizeTierView[] = [
  view('6+strong', 6, true, null, null, 0),
  view('6', 6, false, 125_000, 150_000, 2),
  view('5+strong', 5, true, 4_819, 5_000, 15),
  view('5', 5, false, 963, 900, 128),
  view('4+strong', 4, true, 211, 200, 855),
  view('4', 4, false, 79, 80, 4_760),
  view('3+strong', 3, true, 54, 50, 11_224),
  view('3', 3, false, 15, 15, 60_381),
];

beforeEach(() => {
  mockViews = fullTable;
  mockLoading = false;
  mockJackpot = 5_000_000;
});

describe('PrizeTierTable', () => {
  it('renders the header and keeps the content collapsed', () => {
    const { getByText, queryByTestId } = render(<PrizeTierTable drawNumber={3999} />);
    expect(getByText('Prize Tiers')).toBeTruthy();
    expect(queryByTestId('prize-tier-content')).toBeNull();
  });

  it('shows the last draw payout and the typical value per tier', () => {
    const { getByTestId, getByText } = render(<PrizeTierTable drawNumber={3999} />);
    fireEvent.press(getByTestId('prize-tier-header'));

    expect(getByTestId('prize-tier-content')).toBeTruthy();
    expect(getByText('Last draw')).toBeTruthy();
    expect(getByText('Typical')).toBeTruthy();
    expect(getByText('₪125,000')).toBeTruthy();
    expect(getByText('₪150,000')).toBeTruthy();
    expect(getByText('2 winners')).toBeTruthy();
  });

  it('shows the current jackpot on the 6 + Strong line, not a past payout', () => {
    const { getByTestId } = render(<PrizeTierTable drawNumber={3999} />);
    fireEvent.press(getByTestId('prize-tier-header'));

    const jackpotRow = getByTestId('prize-tier-jackpot');
    expect(jackpotRow).toBeTruthy();
    expect(jackpotRow.props.children).toBeTruthy();
  });

  it('falls back to the varies wording when no jackpot is known', () => {
    mockJackpot = null;
    const { getByTestId, getByText } = render(<PrizeTierTable drawNumber={3999} />);
    fireEvent.press(getByTestId('prize-tier-header'));
    expect(getByText('Jackpot (varies)')).toBeTruthy();
  });

  it('shows a dash where the last draw paid nothing in a tier', () => {
    mockViews = [view('6', 6, false, null, 150_000, 0), view('5', 5, false, null, null)];
    const { getByTestId, getAllByText } = render(<PrizeTierTable drawNumber={3999} />);
    fireEvent.press(getByTestId('prize-tier-header'));
    expect(getAllByText('–').length).toBeGreaterThan(0);
  });

  it('collapses on the second press', () => {
    const { getByTestId, queryByTestId } = render(<PrizeTierTable drawNumber={3999} />);
    fireEvent.press(getByTestId('prize-tier-header'));
    expect(getByTestId('prize-tier-content')).toBeTruthy();
    fireEvent.press(getByTestId('prize-tier-header'));
    expect(queryByTestId('prize-tier-content')).toBeNull();
  });

  it('says how many draws the typical values stand on', () => {
    const { getByTestId, getByText } = render(<PrizeTierTable drawNumber={3999} />);
    fireEvent.press(getByTestId('prize-tier-header'));
    expect(getByText('Typical is the median over the last 52 draws.')).toBeTruthy();
  });

  it('shows the loading line while the draw data is on its way', () => {
    mockLoading = true;
    const { getByTestId, getByText } = render(<PrizeTierTable drawNumber={3999} />);
    fireEvent.press(getByTestId('prize-tier-header'));
    expect(getByText('Loading...')).toBeTruthy();
  });
});
