import React from 'react';
import { render } from '@testing-library/react-native';
import { SwipeCardNumbers } from './swipeCardNumbers';

// The number chips moved out of the swipe card unchanged, so the generated
// numbers and the strong number still render in one row (#112).
describe('SwipeCardNumbers (#112)', () => {
  it('renders every generated number and the strong number', async () => {
    const { getByText } = await render(<SwipeCardNumbers numbers={[3, 7, 14, 21, 28, 35]} strongNumber={9} />);
    for (const n of [3, 7, 14, 21, 28, 35, 9]) {
      expect(getByText(String(n))).toBeTruthy();
    }
  });

  it('renders nothing but the strong number when there are no numbers yet', async () => {
    const { queryByText, getByText } = await render(<SwipeCardNumbers numbers={[]} strongNumber={9} />);
    expect(getByText('9')).toBeTruthy();
    expect(queryByText('3')).toBeNull();
  });
});
