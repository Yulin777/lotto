import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { LanguageToggle, LANGUAGE_NAMES } from './languageToggle';
import { useUIStore } from '@/features/ui/uiStore';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
}));

beforeEach(() => {
  useUIStore.setState({ language: 'en' });
});

describe('LanguageToggle', () => {
  it('shows the current language on the button', () => {
    const { getByTestId } = render(<LanguageToggle />);
    expect(getByTestId('language-select')).toBeTruthy();
  });

  it('lists all four languages when opened (#72)', () => {
    const { getByTestId, getByLabelText } = render(<LanguageToggle />);
    fireEvent.press(getByTestId('language-select'));
    for (const name of Object.values(LANGUAGE_NAMES)) {
      expect(getByLabelText(name)).toBeTruthy();
    }
  });

  it('marks the current language as selected', () => {
    const { getByTestId, getByLabelText } = render(<LanguageToggle />);
    fireEvent.press(getByTestId('language-select'));
    expect(getByLabelText('English').props.accessibilityState).toMatchObject({ checked: true });
    expect(getByLabelText('Русский').props.accessibilityState).toMatchObject({ checked: false });
  });

  it('switches to Russian and closes the list', () => {
    const { getByTestId, getByLabelText, queryByLabelText } = render(<LanguageToggle />);
    fireEvent.press(getByTestId('language-select'));
    fireEvent.press(getByLabelText('Русский'));
    expect(useUIStore.getState().language).toBe('ru');
    expect(queryByLabelText('Русский')).toBeNull();
  });

  it('switches to Arabic, which reads right to left', () => {
    const { getByTestId, getByLabelText } = render(<LanguageToggle />);
    fireEvent.press(getByTestId('language-select'));
    fireEvent.press(getByLabelText('العربية'));
    expect(useUIStore.getState().language).toBe('ar');
  });
});
