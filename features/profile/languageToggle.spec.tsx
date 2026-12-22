import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { LanguageToggle } from './languageToggle';
import { useUIStore } from '@/features/ui/uiStore';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
}));

beforeEach(() => {
  useUIStore.setState({ language: 'en' });
});

describe('LanguageToggle', () => {
  it('renders English and עברית options', () => {
    const { getByText } = render(<LanguageToggle />);
    expect(getByText('English')).toBeTruthy();
    expect(getByText('עברית')).toBeTruthy();
  });

  it('marks English as selected by default', () => {
    const { getByLabelText } = render(<LanguageToggle />);
    expect(getByLabelText('English').props.accessibilityState).toMatchObject({ checked: true });
    expect(getByLabelText('עברית').props.accessibilityState).toMatchObject({ checked: false });
  });

  it('switches to Hebrew when עברית is pressed', () => {
    const { getByText, getByLabelText } = render(<LanguageToggle />);
    fireEvent.press(getByText('עברית'));
    expect(useUIStore.getState().language).toBe('he');
    expect(getByLabelText('עברית').props.accessibilityState).toMatchObject({ checked: true });
  });

  it('switches back to English when English is pressed', () => {
    useUIStore.setState({ language: 'he' });
    const { getByText } = render(<LanguageToggle />);
    fireEvent.press(getByText('English'));
    expect(useUIStore.getState().language).toBe('en');
  });
});
