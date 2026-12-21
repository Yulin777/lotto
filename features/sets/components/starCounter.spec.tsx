import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { StarCounter } from './starCounter';

describe('StarCounter', () => {
  it('renders "0/11 active" when activeCount is 0', () => {
    render(<StarCounter activeCount={0} />);
    expect(screen.getByText('0/11 active')).toBeTruthy();
  });

  it('renders "3/11 active" when activeCount is 3', () => {
    render(<StarCounter activeCount={3} />);
    expect(screen.getByText('3/11 active')).toBeTruthy();
  });

  it('renders "11/11 active" when activeCount is 11', () => {
    render(<StarCounter activeCount={11} />);
    expect(screen.getByText('11/11 active')).toBeTruthy();
  });

  it('always renders 11 indicator dots', () => {
    render(<StarCounter activeCount={4} />);
    expect(screen.getAllByTestId('indicator-dot')).toHaveLength(11);
  });
});
