# Claim each draw before sending its notifications (2026-12-30)

`sendNotifications` claims each draw in `notification_runs` before sending, so a replayed chain notifies once; the claim is released if the run stops before sending anything and finished with sent/failed counts otherwise (#89).
