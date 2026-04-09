import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { PrizeTierTable } from './prizeTierTable';

describe('PrizeTierTable', () => {
  it('renders header with "Prize Tiers" text', () => {
    const { getByText } = render(<PrizeTierTable />);
    expect(getByText('Prize Tiers')).toBeTruthy();
  });

  it('content is hidden by default', () => {
    const { queryByTestId } = render(<PrizeTierTable />);
    expect(queryByTestId('prize-tier-content')).toBeNull();
  });

  it('shows content after pressing header', () => {
    const { getByTestId } = render(<PrizeTierTable />);

    fireEvent.press(getByTestId('prize-tier-header'));

    expect(getByTestId('prize-tier-content')).toBeTruthy();
  });

  it('renders all 8 tier rows when expanded', () => {
    const { getByTestId, getByText } = render(<PrizeTierTable />);

    fireEvent.press(getByTestId('prize-tier-header'));

    expect(getByText('6 + Strong')).toBeTruthy();
    expect(getByText('6')).toBeTruthy();
    expect(getByText('5 + Strong')).toBeTruthy();
    expect(getByText('5')).toBeTruthy();
    expect(getByText('4 + Strong')).toBeTruthy();
    expect(getByText('4')).toBeTruthy();
    expect(getByText('3 + Strong')).toBeTruthy();
    expect(getByText('3')).toBeTruthy();
  });

  it('shows disclaimer text when expanded', () => {
    const { getByTestId, getByText } = render(<PrizeTierTable />);

    fireEvent.press(getByTestId('prize-tier-header'));

    expect(getByText(/Reference only/)).toBeTruthy();
  });

  it('collapses content on second press', () => {
    const { getByTestId, queryByTestId } = render(<PrizeTierTable />);

    fireEvent.press(getByTestId('prize-tier-header'));
    expect(getByTestId('prize-tier-content')).toBeTruthy();

    fireEvent.press(getByTestId('prize-tier-header'));
    expect(queryByTestId('prize-tier-content')).toBeNull();
  });
});
