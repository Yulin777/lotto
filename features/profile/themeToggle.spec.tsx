import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { ThemeToggle } from './themeToggle';

const mockSetColorScheme = jest.fn();
let mockState = {
  colorScheme: 'system' as 'system' | 'light' | 'dark',
  language: 'en' as 'en' | 'he' | 'ru' | 'ar',
  setColorScheme: mockSetColorScheme,
};

jest.mock('@/features/ui/uiStore', () => ({
  ...jest.requireActual('@/features/ui/uiStore'),
  useUIStore: (selector?: (s: typeof mockState) => unknown) =>
    selector ? selector(mockState) : mockState,
}));

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockState = {
    colorScheme: 'system',
    language: 'en',
    setColorScheme: mockSetColorScheme,
  };
});

describe('ThemeToggle', () => {
  it('calls setColorScheme("dark") when Dark is pressed', async () => {
    const { getByText } = await render(<ThemeToggle />);
    await fireEvent.press(getByText('Dark'));
    expect(mockSetColorScheme).toHaveBeenCalledWith('dark');
  });

  it('calls setColorScheme("light") when Light is pressed', async () => {
    const { getByText } = await render(<ThemeToggle />);
    await fireEvent.press(getByText('Light'));
    expect(mockSetColorScheme).toHaveBeenCalledWith('light');
  });

  it('calls setColorScheme("system") when System is pressed', async () => {
    mockState.colorScheme = 'dark';
    const { getByText } = await render(<ThemeToggle />);
    await fireEvent.press(getByText('System'));
    expect(mockSetColorScheme).toHaveBeenCalledWith('system');
  });

  it('reflects active state for current colorScheme', async () => {
    mockState.colorScheme = 'dark';

    const { getByLabelText } = await render(<ThemeToggle />);
    const darkButton = getByLabelText('Dark');
    expect(darkButton.props.accessibilityState).toMatchObject({ checked: true });

    const lightButton = getByLabelText('Light');
    expect(lightButton.props.accessibilityState).toMatchObject({ checked: false });
  });
});
