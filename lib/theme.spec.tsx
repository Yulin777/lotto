import React from 'react';
import { render } from '@testing-library/react-native';
import { Text } from 'react-native';
import * as RN from 'react-native';
import { lightColors, darkColors, getNavigationTheme, useTheme } from './theme';
import { ThemeProvider } from '@/design-system';
import { useUIStore } from '@/features/ui/uiStore';

function ThemeProbe() {
  const { mode, resolvedScheme, isDark, colors } = useTheme();
  return (
    <Text testID="probe">
      {JSON.stringify({ mode, resolvedScheme, isDark, bg: colors.bg })}
    </Text>
  );
}

describe('lib/theme', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    useUIStore.setState({ colorScheme: 'system' });
  });

  it('provides distinct light and dark palettes with all semantic keys', () => {
    expect(Object.keys(lightColors).sort()).toEqual(Object.keys(darkColors).sort());
    expect(lightColors.bg).not.toEqual(darkColors.bg);
    expect(lightColors.text).not.toEqual(darkColors.text);
  });

  it('builds valid React Navigation themes for light and dark', () => {
    const lightNav = getNavigationTheme(false);
    expect(lightNav.dark).toBe(false);
    expect(lightNav.colors.background).toBe(lightColors.bg);
    expect(lightNav.colors.card).toBe(lightColors.surface);

    const darkNav = getNavigationTheme(true);
    expect(darkNav.dark).toBe(true);
    expect(darkNav.colors.background).toBe(darkColors.bg);
    expect(darkNav.colors.card).toBe(darkColors.surface);
  });

  it('resolves explicit light and dark modes regardless of system scheme', async () => {
    jest.spyOn(RN, 'useColorScheme').mockReturnValue('dark');
    useUIStore.setState({ colorScheme: 'light' });

    const { getByTestId, rerender } = await render(<ThemeProbe />);
    expect(JSON.parse(getByTestId('probe').props.children)).toEqual({
      mode: 'light',
      resolvedScheme: 'light',
      isDark: false,
      bg: lightColors.bg,
    });

    jest.spyOn(RN, 'useColorScheme').mockReturnValue('light');
    useUIStore.setState({ colorScheme: 'dark' });
    await rerender(<ThemeProbe />);
    expect(JSON.parse(getByTestId('probe').props.children)).toEqual({
      mode: 'dark',
      resolvedScheme: 'dark',
      isDark: true,
      bg: darkColors.bg,
    });
  });

  it('provider wins over the store fallback when both are present (DS-1 shim)', async () => {
    useUIStore.setState({ colorScheme: 'light' });
    const { getByTestId } = await render(
      <ThemeProvider mode="dark" onModeChange={jest.fn()}>
        <ThemeProbe />
      </ThemeProvider>,
    );
    expect(JSON.parse(getByTestId('probe').props.children)).toEqual({
      mode: 'dark',
      resolvedScheme: 'dark',
      isDark: true,
      bg: darkColors.bg,
    });
  });

  it('follows system color scheme when mode is "system"', async () => {
    const spy = jest.spyOn(RN, 'useColorScheme').mockReturnValue('dark');
    useUIStore.setState({ colorScheme: 'system' });

    const { getByTestId, rerender } = await render(<ThemeProbe />);
    expect(JSON.parse(getByTestId('probe').props.children)).toMatchObject({
      mode: 'system',
      resolvedScheme: 'dark',
      isDark: true,
      bg: darkColors.bg,
    });

    spy.mockReturnValue('light');
    await rerender(<ThemeProbe />);
    expect(JSON.parse(getByTestId('probe').props.children)).toMatchObject({
      mode: 'system',
      resolvedScheme: 'light',
      isDark: false,
      bg: lightColors.bg,
    });
  });
});
