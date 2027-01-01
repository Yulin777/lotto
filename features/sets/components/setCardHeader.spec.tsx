import React, { createRef } from 'react';
import { Pressable } from 'react-native';
import { render } from '@testing-library/react-native';
import { SetCardHeader } from './setCardHeader';
import type { CounterProps } from './filterDetails';

jest.mock('lucide-react-native', () => {
  const { View } = require('react-native');
  return {
    Pin: (props: any) => <View testID="pin-icon" {...props} />,
    Sparkles: (props: any) => <View testID="sparkles-icon" {...props} />,
  };
});

// The header moved out of the card unchanged, so it still shows the source
// badge, the pin and the date on its own (#112).
describe('SetCardHeader (#112)', () => {
  const props = {
    badgeText: 'Manual',
    isGuruPick: false,
    isPinned: true,
    canShowFilters: false,
    showFilters: false,
    // The real props come from useFilterDetails; the header only spreads them.
    counterProps: { ref: createRef(), onPress: jest.fn() } as unknown as CounterProps,
    onLongPress: jest.fn(),
    createdAtLabel: '06/04/2026',
  };

  it('renders the source badge and the creation date', async () => {
    const { getByText } = await render(<SetCardHeader {...props} />);
    expect(getByText('Manual')).toBeTruthy();
    expect(getByText('06/04/2026')).toBeTruthy();
  });

  it('marks a pinned set', async () => {
    const { getByTestId } = await render(<SetCardHeader {...props} />);
    expect(getByTestId('pin-icon')).toBeTruthy();
  });
});
