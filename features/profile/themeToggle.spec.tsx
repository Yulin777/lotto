import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { ThemeToggle } from './themeToggle';

const mockSetColorScheme = jest.fn();
const mockUseUIStore = jest.fn();

jest.mock('@/features/ui/uiStore', () => ({
  useUIStore: () => mockUseUIStore(),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockUseUIStore.mockReturnValue({
    colorScheme: 'system',
    setColorScheme: mockSetColorScheme,
  });
});

describe('ThemeToggle', () => {
  it('calls setColorScheme("dark") when Dark is pressed', () => {
    const { getByText } = render(<ThemeToggle />);
    fireEvent.press(getByText('Dark'));
    expect(mockSetColorScheme).toHaveBeenCalledWith('dark');
  });

  it('calls setColorScheme("light") when Light is pressed', () => {
    const { getByText } = render(<ThemeToggle />);
    fireEvent.press(getByText('Light'));
    expect(mockSetColorScheme).toHaveBeenCalledWith('light');
  });

  it('reflects active state for current colorScheme', () => {
    mockUseUIStore.mockReturnValue({
      colorScheme: 'dark',
      setColorScheme: mockSetColorScheme,
    });

    const { getByLabelText } = render(<ThemeToggle />);
    const darkButton = getByLabelText('Dark');
    expect(darkButton.props.accessibilityState).toEqual({ checked: true });

    const lightButton = getByLabelText('Light');
    expect(lightButton.props.accessibilityState).toEqual({ checked: false });
  });
});
