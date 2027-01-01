#!/usr/bin/env python3
"""Relay Pais results, the upcoming jackpot and per-draw prize tables into Supabase.

Pais drops connections from Supabase's network, so the Edge Functions cannot
download Pais pages themselves. This script (run from a network that can reach
Pais, e.g. an Israeli IP) downloads them and posts them to the functions, which
parse and store:

  * the Pais archive page -> fetchDrawResults, which inserts any missing draws;
  * the Lotto page -> fetchDrawResults, which stores the upcoming jackpot;
  * one per-draw page per new draw -> ingestDrawPrizes, which stores that draw's
    per-tier prize table (#166). The page is only fetched for a draw that has no
    prizes yet, and only the newest few, so this is a catch-up and never a
    history backfill.

It is now only a backup for results: the primary sync runs inside Supabase
(pg_cron calls fetchDrawResults, which reads Lotto Yashir). Until it is removed,
the box cron keeps running hourly and skips Pais entirely once the jackpot for
the upcoming draw is stored and no draw is missing prizes, until that draw's
sales close (Tue/Sat 22:45 Israel time).

Two one-off modes fill the prize history (Ivan, #166):
  --prizes-api START END    draws from the unofficial Azure API (it has up to 3744)
  --prizes-pages START END  draws from the Pais per-draw pages (3745 onward)
Both are safe to re-run: the function never overwrites a stored draw.
"""
import datetime, json, sys, time, urllib.error, urllib.request, pathlib
from zoneinfo import ZoneInfo

HERE = pathlib.Path(__file__).resolve().parent
SECRET = (HERE / ".secret").read_text().strip()
ARCHIVE = "https://www.pais.co.il/lotto/archive.aspx"
LOTTO = "https://www.pais.co.il/lotto/"
DRAW_PAGE = "https://www.pais.co.il/lotto/currentlotto.aspx?lotteryId={}"
API_DRAW = "https://paisapi.azurewebsites.net/lotto/{}"
BASE = "https://mkzrxovaigxuhtuuwros.supabase.co/functions/v1/"
FN = BASE + "fetchDrawResults"
PRIZES_FN = BASE + "ingestDrawPrizes"
STATE = HERE / ".state.json"
IL = ZoneInfo("Asia/Jerusalem")
DRAW_DAYS = (1, 5)  # Python weekday(): Tuesday, Saturday
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
# ingestDrawPrizes caps a request at 10 pages and 200 API draws.
PAGES_PER_POST = 5
API_DRAWS_PER_POST = 100


def fetch(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "he-IL,he"})
    return urllib.request.urlopen(req, timeout=30).read().decode("utf-8", "replace")


def post(url: str, payload: dict) -> dict:
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json", "Authorization": "Bearer " + SECRET},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.loads(resp.read().decode())


def next_close(now: datetime.datetime) -> datetime.datetime:
    """The next draw's sales close (22:45 Israel time) at or after now."""
    for i in range(8):
        d = (now + datetime.timedelta(days=i)).date()
        close = datetime.datetime(d.year, d.month, d.day, 22, 45, tzinfo=IL)
        if d.weekday() in DRAW_DAYS and close > now:
            return close
    raise RuntimeError("no draw day found")


def needed_draws() -> list:
    """Draws the function is still waiting for a prize table on (newest first)."""
    try:
        return list(post(PRIZES_FN, {"need": True}).get("needed") or [])
    except Exception as e:  # noqa: BLE001 - a prizes problem must not stop the results sync
        print(time.strftime("%F %T"), "prize need check failed:", e, file=sys.stderr)
        return []


def sync_prizes(draws: list) -> None:
    """Fetch the per-draw page for each draw and hand the HTML to ingestDrawPrizes."""
    pages = []
    for draw in draws:
        try:
            pages.append({"drawNumber": draw, "html": fetch(DRAW_PAGE.format(draw))})
        except Exception as e:  # noqa: BLE001
            print(time.strftime("%F %T"), f"draw {draw} page fetch failed:", e, file=sys.stderr)
    if not pages:
        return
    result = post(PRIZES_FN, {"prizePages": pages})
    print(time.strftime("%F %T"), "prizes:", json.dumps(result))


def backfill_pages(start: int, end: int) -> int:
    """One-off: prize tables for draws START..END from the Pais per-draw pages."""
    batch = []
    for draw in range(start, end + 1):
        try:
            batch.append({"drawNumber": draw, "html": fetch(DRAW_PAGE.format(draw))})
        except Exception as e:  # noqa: BLE001
            print(time.strftime("%F %T"), f"draw {draw} page fetch failed:", e, file=sys.stderr)
            continue
        if len(batch) >= PAGES_PER_POST:
            print(time.strftime("%F %T"), json.dumps(post(PRIZES_FN, {"prizePages": batch})))
            batch = []
    if batch:
        print(time.strftime("%F %T"), json.dumps(post(PRIZES_FN, {"prizePages": batch})))
    return 0


def backfill_api(start: int, end: int) -> int:
    """One-off: prize tables for draws START..END from the unofficial Azure API."""
    batch = []
    for draw in range(start, end + 1):
        try:
            batch.append(json.loads(fetch(API_DRAW.format(draw))))
        except urllib.error.HTTPError as e:
            # The API simply has no entry for some draws; that is not a failure.
            print(time.strftime("%F %T"), f"draw {draw}: API answered {e.code}", file=sys.stderr)
            continue
        except Exception as e:  # noqa: BLE001
            print(time.strftime("%F %T"), f"draw {draw} API fetch failed:", e, file=sys.stderr)
            continue
        if len(batch) >= API_DRAWS_PER_POST:
            print(time.strftime("%F %T"), json.dumps(post(PRIZES_FN, {"apiDraws": batch})))
            batch = []
    if batch:
        print(time.strftime("%F %T"), json.dumps(post(PRIZES_FN, {"apiDraws": batch})))
    return 0


def main() -> int:
    args = sys.argv[1:]
    if args[:1] == ["--prizes-api"] and len(args) == 3:
        return backfill_api(int(args[1]), int(args[2]))
    if args[:1] == ["--prizes-pages"] and len(args) == 3:
        return backfill_pages(int(args[1]), int(args[2]))

    now = datetime.datetime.now(IL)
    needed = needed_draws()
    try:
        state = json.loads(STATE.read_text())
        if now < datetime.datetime.fromisoformat(state["valid_until"]) and not needed:
            print(time.strftime("%F %T"), "up to date until", state["valid_until"], "- skipped")
            return 0
    except (FileNotFoundError, KeyError, ValueError):
        pass
    html = fetch(ARCHIVE)
    if '"@type": "Event"' not in html and '"@type":"Event"' not in html:
        print(time.strftime("%F %T"), "archive page has no draw events", file=sys.stderr)
        return 1
    payload = {"html": html}
    # The jackpot is best-effort: a failure here must not stop the results sync.
    try:
        lotto_html = fetch(LOTTO)
        if "פרס ראשון (לוטו)" in lotto_html:
            payload["lottoHtml"] = lotto_html
        else:
            print(time.strftime("%F %T"), "lotto page has no jackpot", file=sys.stderr)
    except Exception as e:  # noqa: BLE001
        print(time.strftime("%F %T"), "lotto page fetch failed:", e, file=sys.stderr)
    body = post(FN, payload)
    print(time.strftime("%F %T"), json.dumps(body))
    # The archive post can insert a draw, so ask again rather than reusing the
    # answer from before it.
    sync_prizes(needed_draws())
    try:
        if body.get("jackpot", {}).get("stored"):
            STATE.write_text(json.dumps({"valid_until": next_close(now).isoformat()}))
    except (AttributeError, ValueError):
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
