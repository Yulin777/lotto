# Notify only for the newest draw a catch-up inserted (2026-12-30)

A catch-up sync notifies only for the newest draw it inserted; older backfilled draws are computed silently, so a user back from days offline gets one push, not one per draw (#108).
