# Wire react-query to the device's connectivity, not to a timer (2027-01-02)

#254 replaces the workaround #159 shipped. #159 had no connectivity signal, so `useDraws` polled every 30 seconds while a refresh was failing, and the stale bar could only say "Couldn't refresh" because `isStale` covers a 500 or an expired session as much as a dead network.

What changed and why:

- **`onlineManager` follows NetInfo** (`lib/connectivity.ts`, called once from `Providers`). react-query's reconnect refetch is the mechanism that clears the stale state now, so the poll is gone: an install left offline for hours no longer wakes up every 30 seconds.
- **The trade that comes with removing the poll.** The poll also covered a failed refresh with
  the network up: a 500 or an expired session. Reconnect never fires for those, the banner has
  no button, and recovery now comes from focus, a remount or pull-to-refresh. Deliberate: the
  poll was a 30-second wake-up on every install left offline to cover a case that already has
  three other recovery paths.
- **Unknown reachability counts as online.** `isInternetReachable` is `null` until the first probe answers. Treating that as offline would pause every query on a cold start, including the fetch that would answer the question. Only an explicit `false` or a missing connection is offline.
- **The stale bar has two sentences.** Offline gets "You are offline. Results may not be up to date." because the app can now back that claim up; everything else keeps "Couldn't refresh". The render condition is unchanged, so a device that reports itself offline while the query is healthy shows nothing.
- **The server snapshot for `useIsOnline` is `true`**, so the first render cannot flash the offline wording before NetInfo reports.

Verification limit worth naming: this is wired and tested in jest, but the native module loading in a real Expo build is a device smoke, not something a test proves. #254 stays open until that smoke runs.
