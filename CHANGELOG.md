# Changelog

User-facing changes, newest first. Built from `changelog/unreleased/` by `npm run release-notes`; do not edit by hand.

## 2026-12-31 (changes from Dec 23 to Dec 31)

### New
- Web version of the app, with Google sign-in in the browser.
- Ticket-style prize card on Home, shown on draw days, and the upcoming jackpot in the top banner.
- Analytics: new Last 50, 100, 500 and 1000 draw ranges, and stats now cover every draw since the game moved to 37 numbers.
- Tap a saved set or a review card to see which Expert Pick filters were used.

### Improved
- New name, מספר חזק, and a new app icon.
- Expert Pick uses the full draw history, and waits until the draws are loaded before generating.
- Sets saved on this device are added to your account when you sign in with Google.
- Signing out clears your sets from the device.
- Draw-results notifications simply say the results are in.
- A short note in Profile: the app is not affiliated with Mifal HaPais, is for entertainment only, and is for ages 18+.

### Fixed
- Google sign-in on the web and on Android now signs returning users into their existing account.
- The draw-day countdown ends at sales close, 22:45.
- The top banner no longer says results arrived days after a late update.
- Web layout and scrolling fixes, including swipe cards in bulk review.
- If results or statistics fail to load, you see a message with a Try again button.

### Security
- Safer sign-in, and extra protection for your signed-in session on the web.
