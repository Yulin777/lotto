/**
 * How far the OS text-size setting may grow text in the densest screens.
 *
 * Every Text inherits the OS scale, and the tightest surfaces here are fixed
 * layouts: the 37-cell number grid, the reveal cards and the tab bar. At the
 * 200% setting those clip or overlap, and nothing caught it because there was
 * no test at a scaled size. A cap keeps the OS setting honoured up to the point
 * where the layout still holds, and the components that set it say so where
 * they render (#92).
 */
export const MAX_FONT_SCALE = 1.3;
