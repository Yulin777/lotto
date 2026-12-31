# Build screen split into a header and an actions block (2026-12-31)

`features/sets/buildScreen.tsx` keeps the screen state and layout; the title/Clear/counter row moved to `components/buildHeader.tsx` and Quick Pick, Guru Pick, Save and the free-tier gate moved to `components/buildActions.tsx`. The screen drops from 345 to 285 lines, under the 300-line limit, so it needs no entry when the file-size ratchet lands (#105, #123). The Quick Pick running flag is now mirrored in state, so the button renders its disabled state without reading a ref during render (#97).
