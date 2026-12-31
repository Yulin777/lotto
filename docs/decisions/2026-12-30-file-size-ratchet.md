# Enforce the 300-line file limit as a ratchet (2026-12-30)

The 300-line limit on app TS/TSX files is enforced as a ratchet: a new file over it fails CI, and the 11 legacy files are allowlisted with the issue that refactors each (#105).
