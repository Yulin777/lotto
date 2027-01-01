import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import type { PrizeTierView } from '../prizeTiers';
// Imported before the mocks on purpose: jest.mock is hoisted above these anyway, and
// the factory only reads the mock values when a test renders the card.
import { SystematicTicketsCard } from './systematicTicketsCard';

let mockViews: PrizeTierView[] = [];

jest.mock('../useDrawPrizes', () => ({
  useDrawPrizes: () => ({ views: mockViews, isLoading: false, isError: false, hasDrawPrizes: true }),
}));

const view = (tier: PrizeTierView['tier'], count: number, strong: boolean, lastDraw: number | null, typical: number | null): PrizeTierView => ({
  tier, count, strong, lastDraw, winners: lastDraw === null ? 0 : 2, typical, sampleSize: typical === null ? 0 : 52,
});

beforeEach(() => {
  mockViews = [
    view('6+strong', 6, true, null, 5_000_000),
    view('6', 6, false, 125_000, 150_000),
    view('5+strong', 5, true, 4_819, 5_000),
    view('5', 5, false, 963, 900),
    view('4+strong', 4, true, 211, 200),
    view('4', 4, false, 79, 80),
    view('3+strong', 3, true, 54, 50),
    view('3', 3, false, 15, 15),
  ];
});

describe('SystematicTicketsCard', () => {
  it('stays collapsed until the header is pressed', async () => {
    const { getByText, queryByTestId } = await render(<SystematicTicketsCard drawNumber={3999} />);
    expect(getByText('Systematic tickets')).toBeTruthy();
    expect(queryByTestId('systematic-content')).toBeNull();
  });

  it('shows a row per paying match count for the default size', async () => {
    const { getByTestId, getByText } = await render(<SystematicTicketsCard drawNumber={3999} />);
    await fireEvent.press(getByTestId('systematic-header'));

    expect(getByText('What a ticket of 8 numbers pays for each number of matches.')).toBeTruthy();
    for (const matches of [3, 4, 5, 6]) {
      expect(getByTestId(`systematic-row-${matches}`)).toBeTruthy();
    }
    // A plain 8-number ticket with four matches: C(4,3)*C(4,3)=16 threes at 15 and
    // C(4,4)*C(4,2)=6 fours at 79, so 240 + 474.
    expect(getByText('₪714')).toBeTruthy();
  });

  it('recomputes when another ticket size is chosen', async () => {
    const { getByTestId, getByText } = await render(<SystematicTicketsCard drawNumber={3999} />);
    await fireEvent.press(getByTestId('systematic-header'));
    await fireEvent.press(getByTestId('systematic-size-12'));

    // 4 of 12 drawn: C(4,3)*C(8,3)=224 threes at 15 and C(4,4)*C(8,2)=28 fours at 79,
    // so 3,360 + 2,212. The 8-number ticket paid 714 for the same four matches.
    expect(getByTestId('systematic-row-4')).toBeTruthy();
    expect(getByText('₪5,572')).toBeTruthy();
  });

  it('pays the +strong tiers when the strong number matched', async () => {
    const { getByTestId, getByText, queryByText } = await render(<SystematicTicketsCard drawNumber={3999} />);
    await fireEvent.press(getByTestId('systematic-header'));
    expect(getByText('Not matched')).toBeTruthy();
    // Six matches on a plain 8-number ticket: 15 fours at 79, 12 fives at 963 and one
    // six at 125,000, so 137,741.
    expect(getByText('₪137,741')).toBeTruthy();

    await fireEvent.press(getByTestId('systematic-strong'));
    expect(getByText('Matched')).toBeTruthy();
    expect(queryByText('₪137,741')).toBeNull();
    // Same matches, +strong tiers instead: 15 fours at 211, 12 fives at 4,819 and the
    // 6 + strong at the typical 5,000,000, since nobody won it in the last draw.
    expect(getByText('₪5,060,993')).toBeTruthy();
  });

  it('collapses on the second press', async () => {
    const { getByTestId, queryByTestId } = await render(<SystematicTicketsCard drawNumber={3999} />);
    await fireEvent.press(getByTestId('systematic-header'));
    expect(getByTestId('systematic-content')).toBeTruthy();
    await fireEvent.press(getByTestId('systematic-header'));
    expect(queryByTestId('systematic-content')).toBeNull();
  });
});
