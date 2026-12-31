# Move render-time ref reads and the results drop into effects (2026-12-30)

The results drop plays from an effect keyed on the draw number, and the latest-value refs in useDrawDayState, WebPullToRefresh and FilterSlider are assigned in effects, not during render (#97).
