# Extract the swipe card gesture and parts into their own modules (2026-12-31)

`swipeCard.tsx` is composition only; its gesture and collapse animation moved to `useSwipeCardAnimation`, with the header and the number chips as their own components (#112).
