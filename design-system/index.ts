/**
 * Design system public barrel — the ONLY import path for app code
 * (`@/design-system`). Deep imports are banned by boundary lint (DS-1).
 */
export * from './tokens';
export { ThemeProvider, useTheme, useThemeIfProvided } from './theme/ThemeProvider';
export type {
  Theme,
  ThemeMode,
  ThemeProviderProps,
  ResolvedScheme,
  Direction,
} from './theme/ThemeProvider';
export * as icons from './icons';
export { Text } from './primitives/Text';
export type { TextProps, TextVariant, TextTone, TextAlign } from './primitives/Text';
export { Icon } from './primitives/Icon';
export type { IconProps } from './primitives/Icon';
export { Button } from './primitives/Button';
export type { ButtonProps, ButtonVariant, ButtonSize } from './primitives/Button';
export { IconButton } from './primitives/IconButton';
export type { IconButtonProps, IconButtonVariant, IconButtonSize } from './primitives/IconButton';
export type { Tone } from './primitives/tone';
export { Card } from './primitives/Card';
export type { CardProps, CardVariant, CardPadding, CardBorderTone } from './primitives/Card';
export { Screen } from './primitives/Screen';
export type { ScreenProps, ScreenEdge } from './primitives/Screen';
export { Row, Stack } from './primitives/Stack';
export type { StackProps, StackAlign, StackJustify } from './primitives/Stack';
export { SectionLabel } from './primitives/SectionLabel';
export type { SectionLabelProps } from './primitives/SectionLabel';
export { Divider } from './primitives/Divider';
export type { DividerProps, DividerOrientation } from './primitives/Divider';
export { Chip } from './primitives/Chip';
export type { ChipProps, ChipRole } from './primitives/Chip';
export { Badge } from './primitives/Badge';
export type { BadgeProps, BadgeTone } from './primitives/Badge';
export { EmptyState } from './primitives/EmptyState';
export type { EmptyStateProps } from './primitives/EmptyState';
export { Skeleton } from './primitives/Skeleton';
export type { SkeletonProps, SkeletonShape, SkeletonDimension } from './primitives/Skeleton';
export { Sheet } from './primitives/Sheet';
export type { SheetProps, SheetPlacement, SheetMaxHeight } from './primitives/Sheet';
export { Toggle } from './primitives/Toggle';
export type { ToggleProps } from './primitives/Toggle';
export { Slider } from './primitives/Slider';
export type { SliderProps } from './primitives/Slider';
export { RangeSlider } from './primitives/RangeSlider';
export type { RangeSliderProps } from './primitives/RangeSlider';
export { ListRow } from './primitives/ListRow';
export type { ListRowProps } from './primitives/ListRow';
export { SwitchRow } from './primitives/SwitchRow';
export type { SwitchRowProps } from './primitives/SwitchRow';
export { SegmentedControl } from './primitives/SegmentedControl';
export type {
  SegmentedControlProps,
  SegmentedControlItemProps,
} from './primitives/SegmentedControl';
export { resetReduceMotionState } from './primitives/useReduceMotion';
