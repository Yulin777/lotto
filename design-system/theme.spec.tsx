import React from 'react';
import { Text } from 'react-native';
import * as RN from 'react-native';
import { render } from '@testing-library/react-native';
import { ThemeProvider, useTheme, useThemeIfProvided, lightColors, darkColors, type ThemeMode } from './index';

function Probe() {
  const t = useTheme();
  return (
    <Text testID="probe">
      {JSON.stringify({ mode: t.mode, scheme: t.resolvedScheme, isDark: t.isDark, direction: t.direction, isRtl: t.isRtl, bg: t.colors.bg, md: t.spacing.md })}
    </Text>
  );
}

function renderWith(mode: ThemeMode, onModeChange = jest.fn()) {
  return render(
    <ThemeProvider mode={mode} onModeChange={onModeChange}>
      <Probe />
    </ThemeProvider>,
  );
}

describe('design-system ThemeProvider', () => {
  afterEach(() => jest.restoreAllMocks());

  it('resolves injected explicit modes regardless of system scheme', () => {
    jest.spyOn(RN, 'useColorScheme').mockReturnValue('dark');
    const { getByTestId, rerender } = renderWith('light');
    expect(JSON.parse(getByTestId('probe').props.children)).toEqual({
      mode: 'light', scheme: 'light', isDark: false, direction: 'ltr', isRtl: false, bg: lightColors.bg, md: 12,
    });
    rerender(
      <ThemeProvider mode="dark" onModeChange={jest.fn()}>
        <Probe />
      </ThemeProvider>,
    );
    expect(JSON.parse(getByTestId('probe').props.children)).toMatchObject({
      mode: 'dark', scheme: 'dark', isDark: true, bg: darkColors.bg,
    });
  });

  it('follows system scheme when mode is system', () => {
    jest.spyOn(RN, 'useColorScheme').mockReturnValue('dark');
    const { getByTestId } = renderWith('system');
    expect(JSON.parse(getByTestId('probe').props.children)).toMatchObject({
      mode: 'system', scheme: 'dark', isDark: true,
    });
  });

  it('exposes the injected direction (DS-2); defaults to ltr', () => {
    const { getByTestId } = render(
      <ThemeProvider mode="light" onModeChange={jest.fn()} direction="rtl">
        <Probe />
      </ThemeProvider>,
    );
    expect(JSON.parse(getByTestId('probe').props.children)).toMatchObject({
      direction: 'rtl', isRtl: true,
    });
  });

  it('setMode delegates to the injected onModeChange', () => {
    const onModeChange = jest.fn();
    function Setter() {
      const t = useTheme();
      React.useEffect(() => t.setMode('dark'), [t]);
      return null;
    }
    render(
      <ThemeProvider mode="light" onModeChange={onModeChange}>
        <Setter />
      </ThemeProvider>,
    );
    expect(onModeChange).toHaveBeenCalledWith('dark');
  });

  it('useTheme throws outside provider; useThemeIfProvided returns null', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(/within design-system ThemeProvider/);
    function Maybe() {
      const t = useThemeIfProvided();
      return <Text testID="maybe">{t === null ? 'null' : 'theme'}</Text>;
    }
    expect(render(<Maybe />).getByTestId('maybe').props.children).toBe('null');
    spy.mockRestore();
  });
});
