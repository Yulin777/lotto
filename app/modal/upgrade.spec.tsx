import React from 'react';
import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import { cleanup, fireEvent, render } from '@testing-library/react-native';
import { ThemeProvider, darkColors, lightColors, type Direction } from '@/design-system';
import { useUIStore } from '@/features/ui/uiStore';
import UpgradeModal from './upgrade';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({ router: { back: (...args: unknown[]) => mockBack(...args) } }));

const mockShowAlert = jest.fn();
jest.mock('@/lib/alert', () => ({
  showAlert: (...args: unknown[]) => mockShowAlert(...args),
}));

// Screen is the only safe-area consumer; render its SafeAreaView as a
// plain View so edges/style props stay assertable (as in Screen.spec).
jest.mock('react-native-safe-area-context', () => {
  const { View: RNView } = jest.requireActual('react-native');
  return {
    SafeAreaView: ({ children, ...props }: Record<string, unknown>) => (
      <RNView {...props}>{children as React.ReactNode}</RNView>
    ),
  };
});

function renderUpgrade(mode: 'light' | 'dark' = 'light', direction: Direction = 'ltr') {
  return render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()} direction={direction}>
      <UpgradeModal />
    </ThemeProvider>,
  );
}

type Node = { props: { style?: unknown } };
const flat = (n: Node): ViewStyle & TextStyle => {
  const style = typeof n.props.style === 'function'
    ? (n.props.style as (s: { pressed: boolean }) => unknown)({ pressed: false })
    : n.props.style;
  return StyleSheet.flatten(style as ViewStyle) as ViewStyle & TextStyle;
};

describe('UpgradeModal (DS-5 proof migration, #214)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useUIStore.setState({ language: 'en' });
  });
  afterEach(() => {
    // Unmount before resetting the store so no mounted screen
    // re-renders outside act().
    cleanup();
    useUIStore.setState({ language: 'en' });
  });

  it('renders the paywall content with unchanged copy and prices', () => {
    const { getByText } = renderUpgrade();
    expect(getByText('Upgrade to Pro')).toBeTruthy();
    expect(getByText('Unlock the full power of Lotto Expert')).toBeTruthy();
    expect(getByText('Unlimited sets')).toBeTruthy();
    expect(getByText('Free: 10')).toBeTruthy();
    expect(getByText('Unlimited Expert Picks')).toBeTruthy();
    expect(getByText('Free: 3/week')).toBeTruthy();
    expect(getByText('Full analytics history')).toBeTruthy();
    expect(getByText('Priority support')).toBeTruthy();
    expect(getByText('Start 7-Day Free Trial')).toBeTruthy();
    expect(getByText('Monthly ₪9.90')).toBeTruthy();
    expect(getByText('Yearly ₪89.90')).toBeTruthy();
    expect(getByText('Restore Purchase')).toBeTruthy();
  });

  it('keeps every control labelled with the pre-migration accessible name', () => {
    const { getByTestId } = renderUpgrade();
    const expected: [string, string][] = [
      ['upgrade-close', 'Close'],
      ['upgrade-trial', 'Start 7-Day Free Trial'],
      ['upgrade-monthly', 'Monthly plan at 9.90 shekels'],
      ['upgrade-yearly', 'Yearly plan at 89.90 shekels'],
      ['upgrade-restore', 'Restore Purchase'],
    ];
    for (const [testID, label] of expected) {
      const node = getByTestId(testID);
      expect(node.props.accessibilityRole).toBe('button');
      expect(node.props.accessibilityLabel).toBe(label);
    }
    // Title is now a header for screen-reader navigation.
    expect(getByTestId('upgrade-title').props.accessibilityRole).toBe('header');
  });

  it('close still navigates back; purchase/restore alerts are unchanged', () => {
    const { getByTestId } = renderUpgrade();
    fireEvent.press(getByTestId('upgrade-close'));
    expect(mockBack).toHaveBeenCalledTimes(1);

    for (const testID of ['upgrade-trial', 'upgrade-monthly', 'upgrade-yearly']) {
      fireEvent.press(getByTestId(testID));
    }
    expect(mockShowAlert).toHaveBeenCalledTimes(3);
    expect(mockShowAlert).toHaveBeenCalledWith(
      'Coming Soon',
      'Coming soon — IAP integration requires store setup',
    );

    fireEvent.press(getByTestId('upgrade-restore'));
    expect(mockShowAlert).toHaveBeenLastCalledWith(
      'Restore Purchase',
      'No previous purchases found',
    );
  });

  it('light parity: Screen/Card/Button tokens and rounded geometry', () => {
    const { getByTestId, getByText } = renderUpgrade('light');

    const screen = getByTestId('upgrade-screen');
    expect(flat(screen).backgroundColor).toBe(lightColors.bg);
    expect(flat(screen).flex).toBe(1);
    // All four edges, as the pre-migration SafeAreaView defaulted.
    expect(screen.props.edges).toEqual(['top', 'bottom', 'left', 'right']);
    const scroll = getByTestId('upgrade-screen-scroll');
    const content = StyleSheet.flatten(
      scroll.props.contentContainerStyle as ViewStyle,
    ) as ViewStyle;
    expect(content.padding).toBe(24); // xl, the old paddingHorizontal
    expect(flat(getByTestId('upgrade-screen-header')).paddingHorizontal).toBe(24);

    const medallion = flat(getByTestId('upgrade-medallion'));
    expect(medallion.width).toBe(60);
    expect(medallion.height).toBe(60);
    expect(medallion.backgroundColor).toBe(lightColors.accentSubtle);
    expect(medallion.borderColor).toBe(lightColors.border);
    expect(medallion.borderWidth).toBe(1);
    expect(medallion.marginBottom).toBe(16);

    const title = flat(getByTestId('upgrade-title'));
    expect(title.fontSize).toBe(28); // display step, nearest to 26
    expect(title.fontWeight).toBe('600');
    expect(title.letterSpacing).toBe(-0.6);
    expect(title.color).toBe(lightColors.text);
    expect(title.textAlign).toBe('center');
    expect(title.marginBottom).toBe(4); // 6 equidistant, rounded down

    const card = flat(getByTestId('upgrade-benefits'));
    expect(card.backgroundColor).toBe(lightColors.surface);
    expect(card.borderColor).toBe(lightColors.border);
    expect(card.borderRadius).toBe(16);
    expect(card.padding).toBe(16);
    expect(card.gap).toBe(16);
    expect(card.width).toBe('100%');
    expect(card.marginBottom).toBe(24); // 28 equidistant, rounded down

    const trial = flat(getByTestId('upgrade-trial'));
    expect(trial.backgroundColor).toBe(lightColors.primary);
    expect(trial.borderRadius).toBe(12);
    expect(trial.minHeight).toBe(48); // md, 50 equidistant rounded down
    expect(trial.width).toBe('100%');
    expect(trial.marginBottom).toBe(12);
    const trialLabel = flat(getByText('Start 7-Day Free Trial'));
    expect(trialLabel.color).toBe(lightColors.primaryText);
    expect(trialLabel.fontSize).toBe(15);
    expect(trialLabel.fontWeight).toBe('600');

    for (const testID of ['upgrade-monthly', 'upgrade-yearly']) {
      const plan = flat(getByTestId(testID));
      expect(plan.backgroundColor).toBe(lightColors.surface);
      expect(plan.borderColor).toBe(lightColors.borderStrong);
      expect(plan.borderRadius).toBe(12);
      expect(plan.minHeight).toBe(44); // sm floor, 46 equidistant down
      expect(plan.flex).toBe(1);
    }

    const restore = flat(getByTestId('upgrade-restore'));
    expect(restore.backgroundColor).toBe('transparent'); // ghost
    expect(restore.minHeight).toBe(44);
    // xl scroll padding + xl margin = the old 48dp scroll-end inset.
    expect(restore.marginBottom).toBe(24);

    const close = flat(getByTestId('upgrade-close'));
    expect(close.width).toBe(44); // >=44pt floor, was 36
    expect(close.height).toBe(44);
    expect(close.backgroundColor).toBe(lightColors.surface); // secondary
    expect(close.borderColor).toBe(lightColors.borderStrong);
  });

  it('dark parity: dark tokens, same geometry', () => {
    const { getByTestId, getByText } = renderUpgrade('dark');
    expect(flat(getByTestId('upgrade-screen')).backgroundColor).toBe(darkColors.bg);
    expect(flat(getByTestId('upgrade-medallion')).backgroundColor).toBe(darkColors.accentSubtle);
    expect(flat(getByTestId('upgrade-medallion')).borderColor).toBe(darkColors.border);
    expect(flat(getByTestId('upgrade-title')).color).toBe(darkColors.text);
    expect(flat(getByTestId('upgrade-title')).fontSize).toBe(28);
    const card = flat(getByTestId('upgrade-benefits'));
    expect(card.backgroundColor).toBe(darkColors.surface);
    expect(card.borderColor).toBe(darkColors.border);
    expect(card.padding).toBe(16);
    expect(flat(getByTestId('upgrade-trial')).backgroundColor).toBe(darkColors.primary);
    expect(flat(getByText('Start 7-Day Free Trial')).color).toBe(darkColors.primaryText);
    expect(flat(getByTestId('upgrade-monthly')).borderColor).toBe(darkColors.borderStrong);
    expect(flat(getByTestId('upgrade-close')).backgroundColor).toBe(darkColors.surface);
  });

  it('Hebrew RTL: Hebrew copy/labels and rtl direction through the DS', () => {
    useUIStore.setState({ language: 'he' });
    const { getByTestId, getByText } = renderUpgrade('light', 'rtl');
    expect(getByText('שדרוג ל-Pro')).toBeTruthy();
    expect(getByText('סטים ללא הגבלה')).toBeTruthy();
    expect(getByTestId('upgrade-close').props.accessibilityLabel).toBe('סגירה');
    expect(getByTestId('upgrade-restore').props.accessibilityLabel).toBe('שחזור רכישה');
    expect(flat(getByTestId('upgrade-screen')).direction).toBe('rtl');
    // Logical start/end edges resolve to physical sides under RTL.
    expect(getByTestId('upgrade-screen').props.edges).toEqual([
      'top',
      'bottom',
      'right',
      'left',
    ]);
    expect(flat(getByTestId('upgrade-title')).textAlign).toBe('center');
  });
});
