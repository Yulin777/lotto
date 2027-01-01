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
