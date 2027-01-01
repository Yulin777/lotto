# Dynamic type: capped on the layouts that cannot grow (2027-01-01, #92)

Every `Text` inherits the OS text-size setting. The densest screens are fixed-height
grids of fixed-size text, so at the 200% setting they clip or overlap. The decision is a
cap, not a blanket refusal to scale:

- `lib/textScale.ts` holds `MAX_FONT_SCALE = 1.3`. The OS setting is honoured up to
  where the layout still holds, and the components that cannot reflow set
  `maxFontSizeMultiplier` on their text: the 37-cell number grid, the reveal cards, the
  tab bar and the draw-day prize card.
- Components that reflow instead of clipping (the pre-reveal card, the heatmap cell)
  are deliberately not capped: their text wraps inside a growing container, so scaling
  is safe there.
- Membership rule for the list: "this layout cannot grow". If a reflowing component
  starts clipping, it joins the list rather than getting its own constant.

Each of the three dense surfaces carries a test that asserts the cap, so removing it
fails a spec rather than shipping a clipped screen. The companion piece is
`e2e/a11y.spec.ts`: every visible control on the main flows must have an accessible
name, which is the class of regression no sighted check catches.
