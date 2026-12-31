# Modal screens sit inside the error boundary (2026-12-31)

`app/modal/_layout.tsx` wraps the modal stack in `components/errorBoundary.tsx`, the same boundary the tab screens and the sign-in modal already use. A crash in a modal now shows the "Something went wrong / Try Again" screen instead of a blank modal with no way back (#67).
