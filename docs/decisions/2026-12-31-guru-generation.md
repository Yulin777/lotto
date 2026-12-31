# Expert Pick generation lives in a hook (2026-12-31)

Expert Pick's generation and reveal moved to `useGuruGeneration`, so the reveal timing and the error paths are tested without rendering the modal (#96). Main's full-history loading stays in the screen and its blocked state feeds the hook's `canGenerate`, so a missing history still stops generation (#65).
