/**
 * How far the OS text-size setting may grow text in the densest screens (#92).
 *
 * Every Text inherits the OS scale, and at the 200% setting a layout with no slack
 * clips or overlaps. A cap keeps the OS setting honoured up to the point where the
 * layout still holds.
 *
 * The rule for membership is "this layout cannot grow": the surfaces capped today
 * are the 37-cell number grid, the reveal cards, the tab bar and the draw-day prize
 * card, and each of them sets `maxFontSizeMultiplier` where it renders.
 *
 * Not capped, deliberately, because they reflow instead of clipping: the pre-reveal
 * card and the heatmap cell, whose text wraps within a growing container. If one of
 * them starts clipping at a large size, it joins this list rather than getting its
 * own constant.
 */
export const MAX_FONT_SCALE = 1.3;
