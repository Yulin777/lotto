# Render Quick Pick disabled while the reveal runs (2026-12-30)

The Quick Pick reveal owns its running flag in `useQuickPickAnimation` as state (with a ref only as the synchronous re-entry guard), so the button renders disabled while it runs (#97).
