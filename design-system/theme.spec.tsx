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

async function renderWith(mode: ThemeMode, onModeChange = jest.fn()) {
  return await render(
    <ThemeProvider mode={mode} onModeChange={onModeChange}>
      <Probe />
    </ThemeProvider>,
  );
}

describe('design-system ThemeProvider', () => {
  afterEach(() => jest.restoreAllMocks());

  it('resolves injected explicit modes regardless of system scheme', async () => {
    jest.spyOn(RN, 'useColorScheme').mockReturnValue('dark');
    const { getByTestId, rerender } = await renderWith('light');
    expect(JSON.parse(getByTestId('probe').props.children)).toEqual({
      mode: 'light', scheme: 'light', isDark: false, direction: 'ltr', isRtl: false, bg: lightColors.bg, md: 12,
    });
    await rerender(
      <ThemeProvider mode="dark" onModeChange={jest.fn()}>
        <Probe />
      </ThemeProvider>,
    );
    expect(JSON.parse(getByTestId('probe').props.children)).toMatchObject({
      mode: 'dark', scheme: 'dark', isDark: true, bg: darkColors.bg,
    });
  });

  it('follows system scheme when mode is system', async () => {
    jest.spyOn(RN, 'useColorScheme').mockReturnValue('dark');
    const { getByTestId } = await renderWith('system');
    expect(JSON.parse(getByTestId('probe').props.children)).toMatchObject({
      mode: 'system', scheme: 'dark', isDark: true,
    });
  });

  it('exposes the injected direction (DS-2); defaults to ltr', async () => {
    const { getByTestId } = await render(
      <ThemeProvider mode="light" onModeChange={jest.fn()} direction="rtl">
        <Probe />
      </ThemeProvider>,
    );
    expect(JSON.parse(getByTestId('probe').props.children)).toMatchObject({
      direction: 'rtl', isRtl: true,
    });
  });

  it('setMode delegates to the injected onModeChange', async () => {
    const onModeChange = jest.fn();
    function Setter() {
      const t = useTheme();
      React.useEffect(() => t.setMode('dark'), [t]);
      return null;
    }
    await render(
      <ThemeProvider mode="light" onModeChange={onModeChange}>
        <Setter />
      </ThemeProvider>,
    );
    expect(onModeChange).toHaveBeenCalledWith('dark');
  });

  it('fontScale scales typography tokens only; default is identity (DS-4)', async () => {
    function TypeProbe() {
      const t = useTheme();
      return (
        <Text testID="type-probe">
          {JSON.stringify({
            fontScale: t.fontScale,
            body: t.typography.body,
            overline: t.typography.overline,
            spacingMd: t.spacing.md,
            iconMd: t.iconSizes.md,
          })}
        </Text>
      );
    }
    const scaled = await render(
      <ThemeProvider mode="light" onModeChange={jest.fn()} fontScale={2}>
        <TypeProbe />
      </ThemeProvider>,
    );
    expect(JSON.parse(scaled.getByTestId('type-probe').props.children)).toEqual({
      fontScale: 2,
      body: { fontSize: 30, fontWeight: '500', lineHeight: 42 },
      overline: {
        fontSize: 22,
        fontWeight: '600',
        lineHeight: 28,
        letterSpacing: 1.6,
        textTransform: 'uppercase',
      },
      spacingMd: 12,
      iconMd: 20,
    });
    const plain = await render(
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        <TypeProbe />
      </ThemeProvider>,
    );
    expect(JSON.parse(plain.getByTestId('type-probe').props.children)).toMatchObject({
      fontScale: 1,
      body: { fontSize: 15, lineHeight: 21 },
    });
  });

  it('rejects a non-positive fontScale instead of rendering broken type', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(async () => {
      await render(
        <ThemeProvider mode="light" onModeChange={jest.fn()} fontScale={0}>
          <Probe />
        </ThemeProvider>,
      );
    }).rejects.toThrow(/fontScale must be a positive number/);
    spy.mockRestore();
  });

  it('useTheme throws outside provider; useThemeIfProvided returns null', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(async () => {
      await render(<Probe />);
    }).rejects.toThrow(/within design-system ThemeProvider/);
    function Maybe() {
      const t = useThemeIfProvided();
      return <Text testID="maybe">{t === null ? 'null' : 'theme'}</Text>;
    }
    expect((await render(<Maybe />)).getByTestId('maybe').props.children).toBe('null');
    spy.mockRestore();
  });
});
