# Changelog

User-facing changes, newest first. Built from `changelog/unreleased/` by `npm run release-notes`; do not edit by hand.

## 2026-12-31 (changes from Dec 23 to Dec 31)

### New
- Web version of the app, with Google sign-in in the browser.
  - he: גרסת ווב של האפליקציה, עם התחברות Google בדפדפן.
- Ticket-style prize card on Home, shown on draw days, and the upcoming jackpot in the top banner.
  - he: כרטיס פרסים בסגנון כרטיס לוטו במסך הבית, שמוצג בימי הגרלה, והזכייה הצפויה בבאנר העליון.
- Analytics: new Last 50, 100, 500 and 1000 draw ranges, and stats now cover every draw since the game moved to 37 numbers.
  - he: סטטיסטיקות: טווחים חדשים של 50, 100, 500 ו-1000 ההגרלות האחרונות, והנתונים מכסים כעת כל הגרלה מאז המעבר ל-37 מספרים.
- Tap a saved set or a review card to see which Expert Pick filters were used.
  - he: הקישו על סט שמור או על כרטיס סקירה כדי לראות אילו מסננים של הבחירה החכמה שימשו.

### Improved
- New name, מספר חזק, and a new app icon.
  - he: שם חדש, מספר חזק, ואייקון אפליקציה חדש.
- Expert Pick uses the full draw history, and waits until the draws are loaded before generating.
  - he: הבחירה החכמה משתמשת בכל היסטוריית ההגרלות, וממתינה לטעינת ההגרלות לפני היצירה.
- Sets saved on this device are added to your account when you sign in with Google.
  - he: סטים שנשמרו במכשיר הזה מתווספים לחשבון כשמתחברים עם Google.
- Signing out clears your sets from the device.
  - he: התנתקות מוחקת את הסטים מהמכשיר.
- Draw-results notifications simply say the results are in.
  - he: התראות תוצאות ההגרלה פשוט מודיעות שהתוצאות התפרסמו.
- A short note in Profile: the app is not affiliated with Mifal HaPais, is for entertainment only, and is for ages 18+.
  - he: הערה קצרה בפרופיל: האפליקציה אינה קשורה למפעל הפיס, מיועדת לבידור בלבד ולגילאי 18+.

### Fixed
- Google sign-in on the web and on Android now signs returning users into their existing account.
  - he: התחברות Google בווב ובאנדרואיד מחזירה משתמשים קיימים לחשבון שלהם.
- The draw-day countdown ends at sales close, 22:45.
  - he: הספירה לאחור ביום ההגרלה מסתיימת בשעת סגירת המכירה, 22:45.
- The top banner no longer says results arrived days after a late update.
  - he: הבאנר העליון כבר לא מציג שהתוצאות הגיעו ימים אחרי עדכון מאוחר.
- Web layout and scrolling fixes, including swipe cards in bulk review.
  - he: תיקוני פריסה וגלילה בווב, כולל כרטיסי החלקה בסקירה מרובה.
- If results or statistics fail to load, you see a message with a Try again button.
  - he: אם התוצאות או הסטטיסטיקות לא נטענות, מוצגת הודעה עם כפתור נסו שוב.

### Security
- Safer sign-in, and extra protection for your signed-in session on the web.
  - he: התחברות בטוחה יותר, והגנה נוספת על החיבור שלכם בווב.
