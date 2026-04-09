# Pais.co.il API Research Spike

**Date:** 2026-03-21
**Status:** Complete

## Executive Summary

Pais.co.il exposes several undocumented ASP.NET endpoints that return structured data (JSON and HTML). No authentication or API keys required. No bot protection encountered during testing from a local machine. All endpoints respond to simple `curl` requests with minimal headers.

**Key finding:** We do NOT need to scrape rendered HTML pages. Pais has dedicated data endpoints that return structured, parseable responses.

---

## Discovered Endpoints

### 1. Draw Results (HTML)

**Endpoint:** `GET /lotto/showMoreResults.aspx`

Returns HTML fragments with draw results (winning numbers, strong number, date, total prizes).

| Parameter | Type | Description |
|-----------|------|-------------|
| `fromIndex` | int | Pagination offset (0-based) |
| `amount` | int | Number of results to return (tested up to 100) |

**Example:**
```
GET /lotto/showMoreResults.aspx?fromIndex=0&amount=10
```

**Response format:** HTML `<ol>` with `<li>` items containing:
- Draw number (e.g., 3907)
- Date + time (e.g., 17/03/26, 23:10)
- Strong number (1-7)
- 6 winning numbers (1-37)
- Total prizes amount (e.g., "12,325,873 ₪")
- Link to detailed draw page

**Notes:**
- Returns latest draws first (descending order)
- Response includes hidden form fields `fromNumUpdate`/`toNumUpdate` with draw number range
- Data is in Hebrew HTML but numbers are easily extractable via regex or HTML parsing
- Pagination: use `fromIndex=10&amount=10` for next page

### 2. Double Lotto / Extra Results (HTML)

**Endpoint:** `GET /lotto/showMoreResultsExtra.aspx`

Same parameters and structure as `showMoreResults.aspx` but returns the "Extra" (Double Lotto) draw results.

**Response format:** Same HTML structure with 6 digits (0-9 each, can repeat) and total prizes.

### 3. Detailed Draw Page (HTML)

**Endpoint:** `GET /Lotto/CurrentLotto.aspx`

| Parameter | Type | Description |
|-----------|------|-------------|
| `lotteryId` | int | Draw number |

**Example:**
```
GET /Lotto/CurrentLotto.aspx?lotteryId=3907
```

**Response:** Full HTML page with complete prize tier breakdown:
- 6+Strong: 9,000,000 ₪
- 6: 0 ₪
- 5+Strong: 3,439 ₪
- 5: 892 ₪
- 4+Strong: 150 ₪
- 4: 52 ₪
- 3+Strong: 42 ₪
- 3: 10 ₪

Both Regular and Double Lotto prize tiers included.

### 4. Next Draw Date + Jackpot (JSON)

**Endpoint:** `GET /include/getNextLotteryDate.ashx`

| Parameter | Type | Description |
|-----------|------|-------------|
| `type` | int | Game type: 1=Lotto, 2=Chance, etc. |

**Example:**
```
GET /include/getNextLotteryDate.ashx?type=1
```

**Response (JSON):**
```json
[{
  "nextLottoryDate": "Mar 21, 2026 22:45:00",
  "displayDate": "21/03/2026",
  "displayTime": "22:45",
  "firstPrize": 5000000,
  "secondPrize": 1500000,
  "LotteryNumber": 3908
}]
```

**This is the jackpot endpoint.** `firstPrize` = Regular Lotto jackpot, `secondPrize` = second tier prize. Double Lotto jackpot = `firstPrize * 2` (calculated client-side).

### 5. Draw Number Range (JSON)

**Endpoint:** `GET /Lotto/LottoWinCheck/MinMaxGameValues.ashx`

No parameters required. Returns min/max draw numbers for all games.

**Response (JSON):**
```json
[
  {"game":"Lotto","type":"max","val":"3907"},
  {"game":"Lotto","type":"min","val":"1080"},
  {"game":"123","type":"max","val":"8232"},
  ...
]
```

**Note:** Lotto draw numbers range from 1080 to 3907 (current). Draw 1080 corresponds to ~May 2011 when the Strong Number changed from 1-8 to 1-7.

### 6. Statistics API (JSON)

**Endpoint:** `POST /statistics/Statistics.ashx`

Content-Type: `application/x-www-form-urlencoded`

| Parameter | Type | Description |
|-----------|------|-------------|
| `gameType` | string | `Lotto`, `777`, `123`, `Chance`, `Keno` |
| `statType` | string | See table below |
| `fromDate` | string | Start date filter (DD/MM/YYYY), empty = no filter |
| `toDate` | string | End date filter (DD/MM/YYYY), empty = no filter |
| `fromNum` | string | Start draw number filter, empty = no filter |
| `toNum` | string | End draw number filter, empty = no filter |
| `amount` | int | Number of recent draws to analyze (0 = use date/number range) |

#### Available statTypes for Lotto

| statType | Description | Response Format |
|----------|-------------|-----------------|
| `hot` | Number frequency (ascending by count) | Array of {number, count} for numbers 1-37 |
| `cold` | Same data as `hot` (ascending = cold first) | Same as `hot` |
| `dist` | Distribution (same data, different sort) | Same structure as `hot`/`cold` |
| `hotstrong` | Strong number frequency (1-7) | Array of {number, count} for strong numbers |
| `miillioners` | Millionaire winners data | Prize count + top prize list + sum + count |

**Note:** `coldstrong` does NOT exist. The code always uses `hotstrong` for strong number data regardless of hot/cold/dist mode. The `comb`, `lastViewed`, and `formAmount` statTypes are for the 123 game only.

#### Example: Hot Numbers (last 12 draws)
```
POST /statistics/Statistics.ashx
gameType=Lotto&statType=hot&fromDate=&toDate=&fromNum=&toNum=&amount=12
```

**Response:**
```json
[{
  "location": "1",
  "array": [
    {"number": "17", "count": "0"},
    {"number": "34", "count": "0"},
    ...
    {"number": "35", "count": "5"}
  ]
}]
```

Numbers sorted ascending by count. Each entry has `number` (1-37) and `count` (appearances in range).

#### Example: Strong Number Frequency
```
POST /statistics/Statistics.ashx
gameType=Lotto&statType=hotstrong&fromDate=&toDate=&fromNum=&toNum=&amount=12
```

**Response:**
```json
[{
  "location": "1",
  "array": [
    {"number": "0", "count": "0"},
    {"number": "8", "count": "0"},
    {"number": "3", "count": "2"},
    ...
  ]
}]
```

#### Example: Millionaires
```
POST /statistics/Statistics.ashx
gameType=Lotto&statType=miillioners&fromDate=&toDate=&fromNum=&toNum=&amount=0
```

**Response:**
```json
[
  {"prizeCount": [
    {"shareAmount": "10", "occurences": "0"},
    {"shareAmount": "5", "occurences": "0"},
    {"shareAmount": "1", "occurences": "0"}
  ]},
  {"topPrizeList": []},
  {"sum": "..."},
  {"count": "0"}
]
```

---

## Data Pipeline Architecture Recommendation

### For Draw Results (Primary Pipeline)

Use `showMoreResults.aspx` to fetch and parse draw results:

1. **Initial seed:** Fetch all historical draws in batches of 100 (`fromIndex=0&amount=100`, then `fromIndex=100&amount=100`, etc.)
2. **Ongoing polling:** After each draw (Tue/Sat ~23:00), poll `fromIndex=0&amount=1` every 15 minutes until new draw appears
3. **Parse HTML** to extract: draw number, date, time, 6 numbers, strong number, total prizes
4. **Validation:** Numbers 1-37, strong 1-7, no duplicates in regular numbers, exactly 6 numbers

### For Jackpot Data

Use `getNextLotteryDate.ashx?type=1`:
- Returns current jackpot (`firstPrize`, `secondPrize`) and next draw info
- Poll periodically to update jackpot display
- Double Lotto jackpot = `firstPrize * 2`

### For Analytics / Statistics

**Option A (Recommended): Compute on our backend from raw draw data**
- We store all historical draws in Supabase
- Precompute hot/cold, frequency, distribution, overdue stats server-side
- Full control, no dependency on Pais stats format

**Option B: Use Statistics.ashx as supplementary data source**
- `hot` / `cold` / `dist` for number frequency
- `hotstrong` for strong number frequency
- Useful for validation or as a fallback

### For Prize Tier Data

Use `CurrentLotto.aspx?lotteryId=XXXX`:
- Parse prize tier table from HTML
- Needed per-draw for the educational prize reference table
- Can be fetched lazily when user views draw details

---

## Risk Assessment

### Bot Protection
- **Current status:** No Netskope or WAF blocking observed from local machine
- **Headers needed:** Minimal - `User-Agent` sufficient for most endpoints
- **Statistics.ashx quirk:** Previously returned empty without `X-Requested-With: XMLHttpRequest` header. Adding `Content-Type` and `Origin`/`Referer` headers ensures consistent responses.
- **Risk:** Pais could add bot protection later. Mitigation: Edge Function with rotating user agents, respect rate limits.

### Rate Limiting
- No rate limiting observed during testing
- Recommend conservative polling: every 15 min during draw windows, hourly otherwise
- Historical data: batch with 1-2 second delays between requests

### Data Format Stability
- HTML responses could change layout (CSS classes, DOM structure)
- JSON responses (Statistics.ashx, getNextLotteryDate.ashx) are more stable
- Recommend: Store raw responses for debugging, build resilient parsers with fallbacks

### Strong Number Historical Change
- Before draw 2254 (~May 2011): Strong number range was 1-8
- After draw 2254: Strong number range is 1-7
- The Statistics.js checks for this: `if (parseInt(fromNum) < 2254) amount = 8`
- Recommend: Only use draws >= 2254 for analytics by default

---

## Endpoints NOT Found

- No JSON API for draw results (only HTML from showMoreResults.aspx)
- No direct jackpot history endpoint (only current next draw from getNextLotteryDate.ashx)
- No push/webhook for new results (must poll)
- No official API documentation

---

## Summary of Available Data

| Data Need | Endpoint | Format | Reliability |
|-----------|----------|--------|-------------|
| Draw results (numbers) | showMoreResults.aspx | HTML | High (stable structure) |
| Double Lotto results | showMoreResultsExtra.aspx | HTML | High |
| Prize tier per draw | CurrentLotto.aspx | HTML | Medium (full page) |
| Next draw + jackpot | getNextLotteryDate.ashx | JSON | High |
| Draw number range | MinMaxGameValues.ashx | JSON | High |
| Number frequency | Statistics.ashx (hot/cold/dist) | JSON | High |
| Strong number frequency | Statistics.ashx (hotstrong) | JSON | High |
| Millionaire winners | Statistics.ashx (miillioners) | JSON | High |
