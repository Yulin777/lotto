import React from 'react';
import { render } from '@testing-library/react-native';
import { BuildActions } from './buildActions';

// The actions row moved out of the build screen unchanged (#96).
describe('BuildActions (#96)', () => {
  const base = {
    onQuickPick: jest.fn(),
    quickPickDisabled: false,
    onSave: jest.fn(),
    saveDisabled: false,
    showLimitGate: false,
    isDrawDay: false,
    setCount: 1,
    setLimit: 3,
  };

  it('hides the free-tier gate when the user can still save', async () => {
    const { queryByText } = await render(<BuildActions {...base} />);
    expect(queryByText(/unlimited/i)).toBeNull();
  });

  it('shows the gate with the used count when the limit is reached', async () => {
    const { getByText } = await render(<BuildActions {...base} saveDisabled showLimitGate setCount={3} setLimit={3} />);
    expect(getByText(/3/)).toBeTruthy();
  });
});
