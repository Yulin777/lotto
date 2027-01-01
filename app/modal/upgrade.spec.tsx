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

async function renderUpgrade(mode: 'light' | 'dark' = 'light', direction: Direction = 'ltr') {
  return await render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()} direction={direction}>
      <UpgradeModal />
    </ThemeProvider>,
  );
}

type Node = { props: { style?: unknown } };
// v14 renders host elements only: the lucide glyphs the old type queries found
// are the Svg hosts they render (size -> width, tone -> stroke), and there is no
// way to tell one glyph from another at that level. These assertions therefore
// pin the glyph set — how many, at which size, in which tone — which is what the
// original assertions were collectively proving.
const glyphsOf = (root: { queryAll: (p: (node: { type: string }) => boolean) => { props: Record<string, unknown> }[] }) =>
  root.queryAll((node) => node.type === 'RNSVGSvgView');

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

  it('renders the paywall content with unchanged copy and prices', async () => {
    const { getByText } = await renderUpgrade();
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

  it('keeps every control labelled with the pre-migration accessible name', async () => {
    const { getByTestId } = await renderUpgrade();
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

  it('close still navigates back; purchase/restore alerts are unchanged', async () => {
    const { getByTestId } = await renderUpgrade();
    await fireEvent.press(getByTestId('upgrade-close'));
    expect(mockBack).toHaveBeenCalledTimes(1);

    for (const testID of ['upgrade-trial', 'upgrade-monthly', 'upgrade-yearly']) {
      await fireEvent.press(getByTestId(testID));
    }
    expect(mockShowAlert).toHaveBeenCalledTimes(3);
    expect(mockShowAlert).toHaveBeenCalledWith(
      'Coming Soon',
      'Coming soon — IAP integration requires store setup',
    );

    await fireEvent.press(getByTestId('upgrade-restore'));
    expect(mockShowAlert).toHaveBeenLastCalledWith(
      'Restore Purchase',
      'No previous purchases found',
    );
  });

  it('light parity: Screen/Card/Button tokens and rounded geometry', async () => {
    const { container, getByTestId, getByText } = await renderUpgrade('light');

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
    expect(medallion.borderRadius).toBe(999); // pill, the old circle
    expect(medallion.marginBottom).toBe(16);

    const title = flat(getByTestId('upgrade-title'));
    expect(title.fontSize).toBe(28); // display step, nearest to 26
    expect(title.fontWeight).toBe('600');
    expect(title.lineHeight).toBe(34);
    expect(title.letterSpacing).toBe(-0.6);
    expect(title.color).toBe(lightColors.text);
    expect(title.textAlign).toBe('center');
    expect(title.marginBottom).toBe(4); // 6 equidistant spacing, down

    // Subtitle: body step (15/500 lh 21), secondary tone.
    const subtitle = flat(getByText('Unlock the full power of Lotto Expert'));
    expect(subtitle.fontSize).toBe(15);
    expect(subtitle.fontWeight).toBe('500');
    expect(subtitle.lineHeight).toBe(21);
    expect(subtitle.color).toBe(lightColors.textSecondary);
    expect(subtitle.textAlign).toBe('center');
    expect(subtitle.marginBottom).toBe(24); // 28 equidistant spacing, down

    const card = flat(getByTestId('upgrade-benefits'));
    expect(card.backgroundColor).toBe(lightColors.surface);
    expect(card.borderColor).toBe(lightColors.border);
    expect(card.borderRadius).toBe(16);
    expect(card.padding).toBe(16);
    expect(card.gap).toBe(16);
    expect(card.width).toBe('100%');
    expect(card.marginBottom).toBe(24); // 28 equidistant spacing, down

    // Benefit rows/tiles: gap 14->md 12 (spacing down); tile 36 exact,
    // radius 10->md 12 (radius up), surfaceSecondary shell.
    for (let i = 0; i < 4; i++) {
      const row = flat(getByTestId(`upgrade-benefit-${i}`));
      expect(row.flexDirection).toBe('row');
      expect(row.gap).toBe(12);
      expect(row.alignItems).toBe('center');
      const tile = flat(getByTestId(`upgrade-benefit-tile-${i}`));
      expect(tile.width).toBe(36);
      expect(tile.height).toBe(36);
      expect(tile.borderRadius).toBe(12);
      expect(tile.backgroundColor).toBe(lightColors.surfaceSecondary);
      expect(tile.alignItems).toBe('center');
      expect(tile.justifyContent).toBe('center');
    }
    // Benefit icons 18->md 20 (icon size equidistant, up), accent tone;
    // hero Crown is the lg 24 instance of the same glyph.
    const glyphs = glyphsOf(container);
    // Hero crown 24, five others (4 benefits + close) at 20.
    expect(glyphs.map((n) => Number(n.props.width)).sort((a, b) => a - b)).toEqual([20, 20, 20, 20, 20, 24]);
    // Every glyph but the close X is accent; the X carries the text tone.
    expect(glyphs.map((n) => n.props.stroke).sort()).toEqual(
      [lightColors.accent, lightColors.accent, lightColors.accent, lightColors.accent, lightColors.accent, lightColors.text].sort(),
    );
    // Every glyph (hero, 4 benefits, close) is decorative-hidden; the
    // accessible name lives on the surrounding control/copy.
    const decorative = container.queryAll(
      (node) => node.props.importantForAccessibility === 'no-hide-descendants',
    );
    expect(decorative).toHaveLength(6);
    for (const node of decorative) expect(node.props.accessible).toBe(false);

    // Benefit label body exact (lh 21 added); detail captionSm
    // 12.5/500 lh 18 in secondary — the textMuted->secondary AA delta.
    const benefitLabel = flat(getByText('Unlimited sets'));
    expect(benefitLabel.fontSize).toBe(15);
    expect(benefitLabel.fontWeight).toBe('500');
    expect(benefitLabel.lineHeight).toBe(21);
    expect(benefitLabel.color).toBe(lightColors.text);
    for (const detailText of ['Free: 10', 'Free: 3/week']) {
      const detail = flat(getByText(detailText));
      expect(detail.fontSize).toBe(12.5);
      expect(detail.fontWeight).toBe('500');
      expect(detail.lineHeight).toBe(18);
      expect(detail.color).toBe(lightColors.textSecondary);
    }

    // Button-internal geometry the old pressables lacked (delta list):
    // paddingHorizontal lg 16 / md 12 (was 0), 1dp border on every
    // variant, minWidth 44; explicit label line-heights.
    const trial = flat(getByTestId('upgrade-trial'));
    expect(trial.backgroundColor).toBe(lightColors.primary);
    expect(trial.borderColor).toBe(lightColors.primary);
    expect(trial.borderWidth).toBe(1);
    expect(trial.borderRadius).toBe(12);
    expect(trial.minHeight).toBe(48); // md, 50 equidistant height, down
    expect(trial.minWidth).toBe(44);
    expect(trial.paddingHorizontal).toBe(16);
    expect(trial.width).toBe('100%');
    expect(trial.marginBottom).toBe(12);
    const trialLabel = flat(getByText('Start 7-Day Free Trial'));
    expect(trialLabel.color).toBe(lightColors.primaryText);
    expect(trialLabel.fontSize).toBe(15);
    expect(trialLabel.fontWeight).toBe('600');
    expect(trialLabel.lineHeight).toBe(21);

    const plans = flat(getByTestId('upgrade-plans'));
    expect(plans.flexDirection).toBe('row');
    expect(plans.gap).toBe(8); // 10 equidistant spacing, down
    expect(plans.width).toBe('100%');
    for (const [testID, labelText] of [
      ['upgrade-monthly', 'Monthly ₪9.90'],
      ['upgrade-yearly', 'Yearly ₪89.90'],
    ] as const) {
      const plan = flat(getByTestId(testID));
      expect(plan.backgroundColor).toBe(lightColors.surface);
      expect(plan.borderColor).toBe(lightColors.borderStrong);
      expect(plan.borderWidth).toBe(1);
      expect(plan.borderRadius).toBe(12);
      expect(plan.minHeight).toBe(44); // sm floor, 46 equidistant down
      expect(plan.minWidth).toBe(44);
      expect(plan.paddingHorizontal).toBe(12);
      expect(plan.flex).toBe(1);
      const planLabel = flat(getByText(labelText));
      expect(planLabel.color).toBe(lightColors.text);
      expect(planLabel.fontSize).toBe(13.5);
      expect(planLabel.fontWeight).toBe('600');
      expect(planLabel.lineHeight).toBe(19);
    }

    const restore = flat(getByTestId('upgrade-restore'));
    expect(restore.backgroundColor).toBe('transparent'); // ghost
    expect(restore.borderColor).toBe('transparent');
    expect(restore.borderWidth).toBe(1);
    expect(restore.borderRadius).toBe(12);
    expect(restore.minHeight).toBe(44);
    expect(restore.minWidth).toBe(44);
    expect(restore.paddingHorizontal).toBe(12);
    // Plan-row spacing 20 equidistant -> lg, on restore's marginTop
    // (Row clamps margins, so it cannot live on the plans Row).
    expect(restore.marginTop).toBe(16);
    // xl scroll padding + xl margin = the old 48dp scroll-end inset.
    expect(restore.marginBottom).toBe(24);
    // Restore label: ghost accent/600 bodySm (was textSecondary 400).
    const restoreLabel = flat(getByText('Restore Purchase'));
    expect(restoreLabel.color).toBe(lightColors.accent);
    expect(restoreLabel.fontSize).toBe(13.5);
    expect(restoreLabel.fontWeight).toBe('600');
    expect(restoreLabel.lineHeight).toBe(19);

    const close = flat(getByTestId('upgrade-close'));
    expect(close.width).toBe(44); // >=44pt floor, was 36
    expect(close.height).toBe(44);
    expect(close.minWidth).toBe(44);
    expect(close.minHeight).toBe(44);
    expect(close.borderRadius).toBe(12); // md rounded square, was r18 circle
    expect(close.borderWidth).toBe(1);
    expect(close.backgroundColor).toBe(lightColors.surface); // secondary
    expect(close.borderColor).toBe(lightColors.borderStrong);
    // Close X 18->md 20 (icon size equidistant, up), default text tone
    // (was textSecondary).
    // The close X is the one glyph in the text tone; its size is pinned with the
    // rest of the glyph set above.
    const closeGlyphs = glyphsOf(container).filter((n) => n.props.stroke === lightColors.text);
    expect(closeGlyphs).toHaveLength(1);
    expect(closeGlyphs[0].props.width).toBe(20);
  });

  it('dark parity: dark tokens, same geometry', async () => {
    const { container, getByTestId, getByText } = await renderUpgrade('dark');
    expect(flat(getByTestId('upgrade-screen')).backgroundColor).toBe(darkColors.bg);
    expect(flat(getByTestId('upgrade-medallion')).backgroundColor).toBe(darkColors.accentSubtle);
    expect(flat(getByTestId('upgrade-medallion')).borderColor).toBe(darkColors.border);
    expect(flat(getByTestId('upgrade-title')).color).toBe(darkColors.text);
    expect(flat(getByTestId('upgrade-title')).fontSize).toBe(28);
    // Subtitle/detail keep body/captionSm steps in dark secondary.
    const subtitle = flat(getByText('Unlock the full power of Lotto Expert'));
    expect(subtitle.fontSize).toBe(15);
    expect(subtitle.lineHeight).toBe(21);
    expect(subtitle.color).toBe(darkColors.textSecondary);
    for (const detailText of ['Free: 10', 'Free: 3/week']) {
      const detail = flat(getByText(detailText));
      expect(detail.fontSize).toBe(12.5);
      expect(detail.lineHeight).toBe(18);
      expect(detail.color).toBe(darkColors.textSecondary);
    }
    const card = flat(getByTestId('upgrade-benefits'));
    expect(card.backgroundColor).toBe(darkColors.surface);
    expect(card.borderColor).toBe(darkColors.border);
    expect(card.padding).toBe(16);
    expect(card.gap).toBe(16);
    // Benefit row/tile/icon geometry and tones carry over in dark.
    expect(flat(getByTestId('upgrade-benefit-0')).gap).toBe(12);
    const tile = flat(getByTestId('upgrade-benefit-tile-0'));
    expect(tile.width).toBe(36);
    expect(tile.height).toBe(36);
    expect(tile.borderRadius).toBe(12);
    expect(tile.backgroundColor).toBe(darkColors.surfaceSecondary);
    // Benefit glyphs at 20 in the accent tone, in dark as in light.
    const darkGlyphs = glyphsOf(container).filter((n) => n.props.width === 20);
    expect(darkGlyphs).toHaveLength(5);
    expect(darkGlyphs.filter((n) => n.props.stroke === darkColors.accent)).toHaveLength(4);
    expect(flat(getByTestId('upgrade-plans')).gap).toBe(8);
    const trial = flat(getByTestId('upgrade-trial'));
    expect(trial.backgroundColor).toBe(darkColors.primary);
    expect(trial.borderColor).toBe(darkColors.primary);
    expect(trial.paddingHorizontal).toBe(16);
    expect(trial.minHeight).toBe(48);
    const trialLabel = flat(getByText('Start 7-Day Free Trial'));
    expect(trialLabel.color).toBe(darkColors.primaryText);
    expect(trialLabel.lineHeight).toBe(21);
    for (const [testID, labelText] of [
      ['upgrade-monthly', 'Monthly ₪9.90'],
      ['upgrade-yearly', 'Yearly ₪89.90'],
    ] as const) {
      const plan = flat(getByTestId(testID));
      expect(plan.backgroundColor).toBe(darkColors.surface);
      expect(plan.borderColor).toBe(darkColors.borderStrong);
      expect(plan.paddingHorizontal).toBe(12);
      expect(plan.minHeight).toBe(44);
      const planLabel = flat(getByText(labelText));
      expect(planLabel.color).toBe(darkColors.text);
      expect(planLabel.fontSize).toBe(13.5);
      expect(planLabel.fontWeight).toBe('600');
      expect(planLabel.lineHeight).toBe(19);
    }
    const restore = flat(getByTestId('upgrade-restore'));
    expect(restore.backgroundColor).toBe('transparent');
    expect(restore.borderColor).toBe('transparent');
    expect(restore.paddingHorizontal).toBe(12);
    expect(restore.marginTop).toBe(16);
    const restoreLabel = flat(getByText('Restore Purchase'));
    expect(restoreLabel.color).toBe(darkColors.accent);
    expect(restoreLabel.fontSize).toBe(13.5);
    expect(restoreLabel.fontWeight).toBe('600');
    expect(restoreLabel.lineHeight).toBe(19);
    const close = flat(getByTestId('upgrade-close'));
    expect(close.backgroundColor).toBe(darkColors.surface);
    expect(close.borderColor).toBe(darkColors.borderStrong);
    expect(close.borderRadius).toBe(12);
    expect(close.width).toBe(44);
    expect(close.height).toBe(44);
    const darkClose = glyphsOf(container).filter((n) => n.props.stroke === darkColors.text);
    expect(darkClose).toHaveLength(1);
    expect(darkClose[0].props.width).toBe(20);
  });

  it('Hebrew RTL: Hebrew copy/labels and rtl direction through the DS', async () => {
    useUIStore.setState({ language: 'he' });
    const { getByTestId, getByText } = await renderUpgrade('light', 'rtl');
    expect(getByText('שדרוג ל-Pro')).toBeTruthy();
    expect(getByText('פתחו את כל היכולות של Lotto Expert')).toBeTruthy();
    expect(getByText('סטים ללא הגבלה')).toBeTruthy();
    expect(getByTestId('upgrade-close').props.accessibilityLabel).toBe('סגירה');
    // Hebrew CTA copy and accessible names, trial + both plans.
    expect(getByText('התחילו 7 ימי ניסיון חינם')).toBeTruthy();
    expect(getByTestId('upgrade-trial').props.accessibilityLabel).toBe(
      'התחילו 7 ימי ניסיון חינם',
    );
    expect(getByText('חודשי ₪9.90')).toBeTruthy();
    expect(getByTestId('upgrade-monthly').props.accessibilityLabel).toBe(
      'מסלול חודשי ב-9.90 שקלים',
    );
    expect(getByText('שנתי ₪89.90')).toBeTruthy();
    expect(getByTestId('upgrade-yearly').props.accessibilityLabel).toBe(
      'מסלול שנתי ב-89.90 שקלים',
    );
    expect(getByText('שחזור רכישה')).toBeTruthy();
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
