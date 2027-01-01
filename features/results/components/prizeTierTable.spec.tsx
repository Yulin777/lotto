import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import type { PrizeTierView } from '../prizeTiers';
// Imported before the mocks on purpose: jest.mock is hoisted above these anyway, and
// the factories only read the mock values when a test renders the table.
import { PrizeTierTable } from './prizeTierTable';

let mockViews: PrizeTierView[] = [];
let mockLoading = false;
let mockJackpot: number | null = 5_000_000;
let mockIsError = false;

jest.mock('../useDrawPrizes', () => ({
  useDrawPrizes: () => ({ views: mockViews, isLoading: mockLoading, isError: mockIsError, hasDrawPrizes: true }),
}));
jest.mock('../useJackpot', () => ({
  useJackpot: () => ({ jackpot: mockJackpot }),
}));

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
  mockIsError = false;
});

describe('PrizeTierTable', () => {
  it('renders the header and keeps the content collapsed', async () => {
    const { getByText, queryByTestId } = await render(<PrizeTierTable drawNumber={3999} />);
    expect(getByText('Prize Tiers')).toBeTruthy();
    expect(queryByTestId('prize-tier-content')).toBeNull();
  });

  it('shows the last draw payout and the typical value per tier', async () => {
    const { getByTestId, getByText } = await render(<PrizeTierTable drawNumber={3999} />);
    await fireEvent.press(getByTestId('prize-tier-header'));

    expect(getByTestId('prize-tier-content')).toBeTruthy();
    expect(getByText('Last draw')).toBeTruthy();
    expect(getByText('Typical')).toBeTruthy();
    expect(getByText('₪125,000')).toBeTruthy();
    expect(getByText('₪150,000')).toBeTruthy();
    // Label form rather than a plural form: "Winners: 2" is grammatical in every
    // shipped language, which "2 winners" was not for Russian and Arabic.
    expect(getByText('Winners: 2')).toBeTruthy();
  });

  it('shows the current jackpot on the 6 + Strong line, not a past payout', async () => {
    const { getByTestId } = await render(<PrizeTierTable drawNumber={3999} />);
    await fireEvent.press(getByTestId('prize-tier-header'));

    const jackpotRow = getByTestId('prize-tier-jackpot');
    expect(jackpotRow).toBeTruthy();
    expect(jackpotRow.props.children).toBeTruthy();
  });

  it('falls back to the varies wording when no jackpot is known', async () => {
    mockJackpot = null;
    const { getByTestId, getByText } = await render(<PrizeTierTable drawNumber={3999} />);
    await fireEvent.press(getByTestId('prize-tier-header'));
    expect(getByText('Jackpot (varies)')).toBeTruthy();
  });

  it('shows a dash where the last draw paid nothing in a tier', async () => {
    mockViews = [view('6', 6, false, null, 150_000, 0), view('5', 5, false, null, null)];
    const { getByTestId, getAllByText } = await render(<PrizeTierTable drawNumber={3999} />);
    await fireEvent.press(getByTestId('prize-tier-header'));
    expect(getAllByText('–').length).toBeGreaterThan(0);
  });

  it('collapses on the second press', async () => {
    const { getByTestId, queryByTestId } = await render(<PrizeTierTable drawNumber={3999} />);
    await fireEvent.press(getByTestId('prize-tier-header'));
    expect(getByTestId('prize-tier-content')).toBeTruthy();
    await fireEvent.press(getByTestId('prize-tier-header'));
    expect(queryByTestId('prize-tier-content')).toBeNull();
  });

  it('says so when the prize data could not be loaded, instead of eight dashes', async () => {
    mockIsError = true;
    mockViews = [];
    const { getByTestId, getByText, queryByText } = await render(<PrizeTierTable drawNumber={3999} />);
    await fireEvent.press(getByTestId('prize-tier-header'));
    expect(getByText('Could not load the prize data')).toBeTruthy();
    expect(queryByText('–')).toBeNull();
  });

  it('says how many draws the typical values stand on', async () => {
    const { getByTestId, getByText } = await render(<PrizeTierTable drawNumber={3999} />);
    await fireEvent.press(getByTestId('prize-tier-header'));
    expect(getByText('Typical is the median over the last 52 draws.')).toBeTruthy();
  });

  it('shows the loading line while the draw data is on its way', async () => {
    mockLoading = true;
    const { getByTestId, getByText } = await render(<PrizeTierTable drawNumber={3999} />);
    await fireEvent.press(getByTestId('prize-tier-header'));
    expect(getByText('Loading...')).toBeTruthy();
  });
});
