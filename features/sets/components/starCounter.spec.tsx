import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { StarCounter } from './starCounter';

describe('StarCounter', () => {
  it('renders "0 Improvements Applied" when activeCount is 0', () => {
    render(<StarCounter activeCount={0} />);
    expect(screen.getByText('0')).toBeTruthy();
    expect(screen.getByText('Improvements Applied')).toBeTruthy();
  });

  it('renders "3 Improvements Applied" when activeCount is 3', () => {
    render(<StarCounter activeCount={3} />);
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText('Improvements Applied')).toBeTruthy();
  });

  it('renders "7 Improvements Applied" when activeCount is 7', () => {
    render(<StarCounter activeCount={7} />);
    expect(screen.getByText('7')).toBeTruthy();
    expect(screen.getByText('Improvements Applied')).toBeTruthy();
  });

  it('always renders 7 star characters', () => {
    render(<StarCounter activeCount={4} />);
    const stars = screen.getAllByText('★');
    expect(stars).toHaveLength(7);
  });
});
