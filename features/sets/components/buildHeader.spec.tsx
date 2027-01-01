import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { BuildHeader } from './buildHeader';

// The header moved out of the build screen unchanged (#96).
describe('BuildHeader (#96)', () => {
  it('shows how many numbers are picked', async () => {
    const { getByText } = await render(
      <BuildHeader selectedCount={3} maxNumbers={6} canClear onClear={jest.fn()} />,
    );
    expect(getByText('3/6')).toBeTruthy();
  });

  it('only clears when there is something to clear', async () => {
    const onClear = jest.fn();
    const { getByLabelText, rerender } = await render(
      <BuildHeader selectedCount={0} maxNumbers={6} canClear={false} onClear={onClear} />,
    );
    await fireEvent.press(getByLabelText(/clear/i));
    expect(onClear).not.toHaveBeenCalled();

    await rerender(<BuildHeader selectedCount={2} maxNumbers={6} canClear onClear={onClear} />);
    await fireEvent.press(getByLabelText(/clear/i));
    expect(onClear).toHaveBeenCalled();
  });
});
