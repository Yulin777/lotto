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
  it('shows the current language on the button', async () => {
    const { getByTestId } = await render(<LanguageToggle />);
    expect(getByTestId('language-select')).toBeTruthy();
  });

  it('lists all four languages when opened (#72)', async () => {
    const { getByTestId, getByLabelText } = await render(<LanguageToggle />);
    await fireEvent.press(getByTestId('language-select'));
    for (const name of Object.values(LANGUAGE_NAMES)) {
      expect(getByLabelText(name)).toBeTruthy();
    }
  });

  it('marks the current language as selected', async () => {
    const { getByTestId, getByLabelText } = await render(<LanguageToggle />);
    await fireEvent.press(getByTestId('language-select'));
    expect(getByLabelText('English').props.accessibilityState).toMatchObject({ checked: true });
    expect(getByLabelText('Русский').props.accessibilityState).toMatchObject({ checked: false });
  });

  it('switches to Russian and closes the list', async () => {
    const { getByTestId, getByLabelText, queryByLabelText } = await render(<LanguageToggle />);
    await fireEvent.press(getByTestId('language-select'));
    await fireEvent.press(getByLabelText('Русский'));
    expect(useUIStore.getState().language).toBe('ru');
    expect(queryByLabelText('Русский')).toBeNull();
  });

  it('switches to Arabic, which reads right to left', async () => {
    const { getByTestId, getByLabelText } = await render(<LanguageToggle />);
    await fireEvent.press(getByTestId('language-select'));
    await fireEvent.press(getByLabelText('العربية'));
    expect(useUIStore.getState().language).toBe('ar');
  });

  it('gives the sheet its own direction, because the modal renders outside the RTL root (#72 review)', async () => {
    useUIStore.setState({ language: 'he' });
    const { getByTestId, getAllByLabelText } = await render(<LanguageToggle />);
    await fireEvent.press(getByTestId('language-select'));
    const sheet = getAllByLabelText('שפה').find((node) => node.props.accessibilityRole === 'radiogroup');
    expect(sheet).toBeTruthy();
    const style = Array.isArray(sheet!.props.style)
      ? Object.assign({}, ...sheet!.props.style)
      : sheet!.props.style;
    expect(style.direction).toBe('rtl');
  });

  it('names the radiogroup and gives the backdrop a labelled way out (#72 review)', async () => {
    const { getByTestId, getByLabelText, getAllByLabelText } = await render(<LanguageToggle />);
    await fireEvent.press(getByTestId('language-select'));
    // The group is a real node in the tree, not a role on an accessible={false} pressable.
    const group = getAllByLabelText('Language').find((node) => node.props.accessibilityRole === 'radiogroup');
    expect(group).toBeTruthy();
    const backdrop = getByLabelText('Cancel');
    expect(backdrop.props.accessibilityRole).toBe('button');
    await fireEvent.press(backdrop);
    expect(useUIStore.getState().language).toBe('en');
  });

  it('announces whether the list is open', async () => {
    const { getByTestId } = await render(<LanguageToggle />);
    expect(getByTestId('language-select').props.accessibilityState).toMatchObject({ expanded: false });
    await fireEvent.press(getByTestId('language-select'));
    expect(getByTestId('language-select').props.accessibilityState).toMatchObject({ expanded: true });
  });

  it('reads each language name with its own pronunciation rules', async () => {
    const { getByTestId, getByLabelText } = await render(<LanguageToggle />);
    await fireEvent.press(getByTestId('language-select'));
    expect(getByLabelText('Русский').props.accessibilityLanguage).toBe('ru');
    expect(getByLabelText('العربية').props.accessibilityLanguage).toBe('ar');
  });
});
