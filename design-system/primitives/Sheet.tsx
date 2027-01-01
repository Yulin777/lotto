import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
} from 'react-native';
import { X } from '../icons';
import { useTheme } from '../theme/ThemeProvider';
import { radius, spacing, type SpacingStep } from '../tokens';
import { assertAccessibleName } from './buttonVariants';
import { IconButton } from './IconButton';
import { SHEET_STYLE_CLAMP, type SheetLayoutStyle } from './layoutStyle';
import { useReduceMotion } from './useReduceMotion';

/** Bottom-anchored sheet, or centered dialog (the app's two shells). */
export type SheetPlacement = 'bottom' | 'center';
export type SheetMaxHeight = number | `${number}%`;

export interface SheetProps {
  visible: boolean;
  /** Backdrop press (unless disabled), Android back / web Escape
   * (`onRequestClose`), and the optional close button all land here. */
  onClose: () => void;
  /** Required screen-reader name, announced on open (incl.
   * mounting already-visible); already-translated, empty throws
   * in dev. Duplicating a visible heading is deliberate: the
   * announce guarantees the name wherever focus lands (#213
   * device pass checks for double-read). */
  accessibilityLabel: string;
  /** Default `bottom`: full-bleed, radius.xl top, top border
   * (delete-confirm). `center`: spacing.xxl backdrop inset every
   * side, shrink-wrapped centered sheet, radius.lg (card-info/
   * menu/number-detail); stretch passes style width '100%'
   * (language), caps pass maxWidth in style. */
  placement?: SheetPlacement;
  /** Padding from the spacing scale. Default `lg`. */
  padding?: SpacingStep | 'none';
  /** Gap between children from the spacing scale. Default `none`. */
  gap?: SpacingStep | 'none';
  /** Height cap prop (style maxHeight is clamped, never silently
   * overridden). Default '100%' of the backdrop content box —
   * inside the center inset, so tall sheets never touch the
   * edges. Tall sheets pass e.g. '80%' (number-detail) + scroll. */
  maxHeight?: SheetMaxHeight;
  /** Scrollable children for tall sheets (DS-5 recipe): ScrollView
   * bounded by maxHeight, close row fixed above it, bottom
   * padding/inset on the scroll content. Default off. */
  scroll?: boolean;
  /** Home-indicator inset injected as a number (only Screen may
   * import safe-area-context, DS-3). Bottom only, default 0;
   * invalid throws in dev, clamps to 0 in production. */
  bottomInset?: number;
  /** Shadow opt-in (`shadow.sheet`); flat default (D6), matching
   * the existing shells, which cast no shadow over the backdrop. */
  elevated?: boolean;
  /** Backdrop-press dismiss. Default on. Turning it off with
   * neither `closeLabel` nor `backdropLabel` dev-warns: the sheet
   * must carry a labelled way out in its children. */
  dismissOnBackdropPress?: boolean;
  /**
   * Explicit close affordance: when set, an X IconButton with this
   * (already-translated) label renders at the sheet's logical end
   * above the children and calls `onClose`.
   */
  closeLabel?: string;
  /** Labelled backdrop button (language/number-detail pattern).
   * Default unset: dismiss-only, hidden from assistive tech
   * (#92) — sheet then needs a labelled way out in closeLabel/
   * children. With dismissOnBackdropPress={false} it is a dead
   * button: throws in dev, semantics dropped in production. */
  backdropLabel?: string;
  testID?: string;
  /** Layout only (margins, box dims except maxHeight, display);
   * placement, visuals and padding are owned — see layoutStyle.ts. */
  style?: StyleProp<SheetLayoutStyle>;
  children: ReactNode;
}

const BORDER_WIDTH = 1;

function resolveBottomInset(value: number): number {
  if (Number.isFinite(value) && value >= 0) return value;
  const message = 'Sheet: bottomInset must be a finite, non-negative number';
  if (__DEV__) throw new Error(message);
  console.warn(message);
  return 0;
}

function resolveMaxHeight(value: SheetMaxHeight): SheetMaxHeight {
  const numeric = typeof value === 'number' ? value : Number.parseFloat(value);
  const valid =
    Number.isFinite(numeric) &&
    numeric > 0 &&
    (typeof value === 'number' || numeric <= 100);
  if (valid) return value;
  const message = 'Sheet: maxHeight must be a positive number or a percentage up to 100%';
  if (__DEV__) throw new Error(message);
  console.warn(message);
  return '100%';
}

/**
 * DS Sheet primitive (DS-7, #213): children composition over RN
 * `Modal`, not @gorhom/bottom-sheet — the issue asks for a modal
 * shell (children, onClose, backdrop token, reduced motion,
 * screen-reader label), every existing shell is RN Modal + fade,
 * and gorhom is a dev-only Storybook dependency whose runtime move
 * would also need a DS-boundary exception (design-system/ imports
 * only react/react-native/itself) plus gesture-handler/reanimated
 * in the extraction peer set. Drag-to-dismiss is therefore not in
 * this API; if a future sheet needs gestures, that is a deliberate
 * dependency decision, not a silent swap (decision doc
 * docs/decisions/2027-01-01-sheet-modal.md).
 *
 * Motion: `fade` (the existing shells), or `none` while reduced
 * motion is on OR not yet known — the shared tri-state read
 * (useReduceMotion) subscribes on mount, visible or not, so the
 * setting is settled long before a user opens the sheet, and a
 * reduced-motion user never sees a first-open fade.
 *
 * Accessibility: the required label is announced on open and
 * `accessibilityViewIsModal` marks the sheet modal for VoiceOver;
 * whether focus traps inside, reaches a labelled backdrop, and
 * returns to the trigger on close is device behaviour — on the
 * #213 device-pass checklist (VoiceOver + TalkBack), not claimed
 * proven here. Direction comes from ThemeProvider — a Modal
 * escapes the app root's RTL shell (#72), so the sheet sets its
 * own. No statusBarTranslucent/presentationStyle: the existing
 * shells set neither, and parity is by construction.
 */
export function Sheet({
  visible,
  onClose,
  accessibilityLabel,
  placement = 'bottom',
  padding = 'lg',
  gap = 'none',
  maxHeight = '100%',
  scroll = false,
  bottomInset = 0,
  elevated = false,
  dismissOnBackdropPress = true,
  closeLabel,
  backdropLabel,
  testID,
  style,
  children,
}: SheetProps) {
  const theme = useTheme();
  const reduceMotion = useReduceMotion();
  assertAccessibleName(accessibilityLabel, 'Sheet');
  if (closeLabel !== undefined) assertAccessibleName(closeLabel, 'Sheet closeLabel');
  if (backdropLabel !== undefined) assertAccessibleName(backdropLabel, 'Sheet backdropLabel');
  const inset = resolveBottomInset(bottomInset);
  const cap = resolveMaxHeight(maxHeight);
  const labelledBackdrop = backdropLabel !== undefined && dismissOnBackdropPress;
  if (backdropLabel !== undefined && !dismissOnBackdropPress) {
    const message =
      'Sheet: backdropLabel with dismissOnBackdropPress={false} is a labelled button that does nothing';
    if (__DEV__) throw new Error(message);
    console.warn(message);
  }

  const wasVisible = useRef(false);
  const warnedNoWayOut = useRef(false);
  useEffect(() => {
    if (visible && !wasVisible.current) {
      AccessibilityInfo.announceForAccessibility(accessibilityLabel);
    }
    wasVisible.current = visible;
    if (
      __DEV__ &&
      visible &&
      !dismissOnBackdropPress &&
      closeLabel === undefined &&
      backdropLabel === undefined &&
      !warnedNoWayOut.current
    ) {
      warnedNoWayOut.current = true;
      console.warn(
        'Sheet: backdrop dismiss is off with no closeLabel/backdropLabel — ' +
          'ensure the children carry a labelled way out',
      );
    }
  }, [visible, accessibilityLabel, dismissOnBackdropPress, closeLabel, backdropLabel]);

  const pad = padding === 'none' ? 0 : spacing[padding];
  const gapValue = gap === 'none' ? 0 : spacing[gap];
  const bottomPad = pad + (placement === 'bottom' ? inset : 0);
  const themed = useMemo(
    () =>
      StyleSheet.create({
        backdrop: {
          flex: 1,
          backgroundColor: theme.colors.overlay,
          justifyContent: placement === 'bottom' ? 'flex-end' : 'center',
          alignItems: placement === 'bottom' ? 'stretch' : 'center',
          paddingHorizontal: placement === 'center' ? spacing.xxl : 0,
          paddingVertical: placement === 'center' ? spacing.xxl : 0,
          direction: theme.direction,
        },
        sheet: {
          ...SHEET_STYLE_CLAMP,
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          maxHeight: cap,
          paddingTop: pad,
          // Scroll: bottom padding/inset live on the scroll content
          // so the last child clears the home indicator at rest.
          paddingBottom: scroll ? 0 : bottomPad,
          paddingStart: pad,
          paddingEnd: pad,
          gap: gapValue,
          direction: theme.direction,
          opacity: 1,
          ...(placement === 'bottom'
            ? {
                borderTopWidth: BORDER_WIDTH,
                borderTopStartRadius: radius.xl,
                borderTopEndRadius: radius.xl,
              }
            : { borderWidth: BORDER_WIDTH, borderRadius: radius.lg }),
          ...(elevated ? theme.shadow.sheet : null),
        },
        scrollContent: {
          paddingBottom: bottomPad,
          gap: gapValue,
        },
      }),
    [theme, placement, pad, bottomPad, gapValue, cap, scroll, elevated],
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion === false ? 'fade' : 'none'}
      onRequestClose={onClose}
    >
      <Pressable
        testID={testID ? `${testID}-backdrop` : undefined}
        accessible={labelledBackdrop}
        accessibilityRole={labelledBackdrop ? 'button' : undefined}
        accessibilityLabel={labelledBackdrop ? backdropLabel : undefined}
        style={themed.backdrop}
        onPress={dismissOnBackdropPress ? onClose : undefined}
      >
        <Pressable
          testID={testID}
          // Inner sheet: taps must not reach the backdrop (the
          // existing shells' pattern). Not an accessible element
          // itself — children keep their own names — but marked
          // modal for VoiceOver (device-verified in the #213 pass).
          accessible={false}
          accessibilityViewIsModal
          accessibilityLabel={accessibilityLabel}
          onPress={() => {}}
          style={[style, themed.sheet]}
        >
          {closeLabel !== undefined ? (
            <View testID={testID ? `${testID}-close-row` : undefined} style={styles.closeRow}>
              <IconButton
                testID={testID ? `${testID}-close` : undefined}
                icon={X}
                size="sm"
                accessibilityLabel={closeLabel}
                onPress={onClose}
              />
            </View>
          ) : null}
          {scroll ? (
            <ScrollView
              testID={testID ? `${testID}-scroll` : undefined}
              style={styles.scroll}
              contentContainerStyle={themed.scrollContent}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
          ) : (
            children
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  // Logical end: direction on the sheet flips flex-end in RTL.
  closeRow: { alignItems: 'flex-end' },
  // Bounded by the sheet's maxHeight cap; shrink, never grow the
  // sheet past its content when content is short.
  scroll: { flexShrink: 1 },
});
