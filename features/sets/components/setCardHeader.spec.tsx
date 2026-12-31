import React from 'react';
import { render } from '@testing-library/react-native';
import { SetCardHeader } from './setCardHeader';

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
    counterProps: {},
    onLongPress: jest.fn(),
    createdAtLabel: '06/04/2026',
  };

  it('renders the source badge and the creation date', () => {
    const { getByText } = render(<SetCardHeader {...props} />);
    expect(getByText('Manual')).toBeTruthy();
    expect(getByText('06/04/2026')).toBeTruthy();
  });

  it('marks a pinned set', () => {
    const { getByTestId } = render(<SetCardHeader {...props} />);
    expect(getByTestId('pin-icon')).toBeTruthy();
  });
});
