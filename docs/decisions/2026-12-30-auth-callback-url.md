# Keep the auth callback inside the app when scrubbing the URL (2026-12-30)

The web auth callback scrubs only the query and hash from the address bar and leaves the destination to the router, so a sub-path deployment stays inside the app (#109).

## Clearing the router's params, not racing its sync (2027-01-02, #289)

Scrubbing the address bar alone was not enough: expo-router parses the callback URL at boot and writes the bar back from its own location on its next history sync, which put the tokens back. The first attempt covered that with a second scrub 250ms later — a guess at when the sync runs, with a timer that outlived the screen.

The fix is to make the router's location match the scrubbed URL: `useCallbackScrub` clears every param the route was given (`router.setParams` with `undefined` per key) right after the scrub, so a later sync has nothing to restore. Clearing was chosen over a replace navigation to the same path because replace remounts the callback screen, which cancels the code exchange it is in the middle of running.

The scrub itself is deferred one task, and only for ordering: the screen reads the callback URL in its own effect, so scrubbing synchronously would remove the code before the exchange can read it. That ordering is guarded by the `?code=` spec, which goes red if the scrub ever runs first.
