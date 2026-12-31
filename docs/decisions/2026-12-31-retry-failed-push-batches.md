# Retry a push batch that never reached Expo (#136)

`sendNotifications` sends in batches and counted a failed batch as lost: a 5xx or a dropped connection meant those users got no alert for that draw, and the claim is finished either way, so no later run retried them.

The batch send now goes through `_shared/retry.ts`: up to three attempts with linear backoff, retrying only a network error, a 429 or a 5xx. A 4xx is the request being wrong and is not retried. Retrying is safe because a batch that never reached Expo was not delivered - nobody receives it twice. The per-draw claim logic (#89) is untouched: a run that sent nothing still releases its claim, and a run that sent part of a draw still keeps it.
