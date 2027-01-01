/**
 * Design system public barrel — the ONLY import path for app code
 * (`@/design-system`). Deep imports are banned by boundary lint (DS-1).
 */
export * from './tokens';
export { ThemeProvider, useTheme, useThemeIfProvided } from './theme/ThemeProvider';
export type { Theme, ThemeMode, ThemeProviderProps, ResolvedScheme } from './theme/ThemeProvider';
export * as icons from './icons';
