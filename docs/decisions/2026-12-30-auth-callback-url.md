# Keep the auth callback inside the app when scrubbing the URL (2026-12-30)

The web auth callback scrubs only the query and hash from the address bar and leaves the destination to the router, so a sub-path deployment stays inside the app (#109).
