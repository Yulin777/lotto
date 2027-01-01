import React from 'react';
import { render } from '@testing-library/react-native';
import { CombinationBadge } from './combinationBadge';

describe('CombinationBadge', () => {
  it('returns null for standard set size 6', async () => {
    const { toJSON } = await render(<CombinationBadge setSize={6} />);
    expect(toJSON()).toBeNull();
  });

  it('shows 28 combinations for set size 8', async () => {
    const { getByText } = await render(<CombinationBadge setSize={8} />);
    expect(getByText('Covers 28 combinations')).toBeTruthy();
  });

  it('shows 210 combinations for set size 10', async () => {
    const { getByText } = await render(<CombinationBadge setSize={10} />);
    expect(getByText('Covers 210 combinations')).toBeTruthy();
  });

  it('shows 924 combinations for set size 12', async () => {
    const { getByText } = await render(<CombinationBadge setSize={12} />);
    expect(getByText('Covers 924 combinations')).toBeTruthy();
  });
});
