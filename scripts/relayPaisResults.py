#!/usr/bin/env python3
"""Relay Pais Lotto results and the upcoming jackpot into Supabase.

Pais drops connections from Supabase's network, so the fetchDrawResults Edge
Function cannot download Pais pages itself. This script (run from a network that
can reach Pais, e.g. an Israeli IP) downloads the Pais archive page and the
Lotto page (which announces the next draw's jackpot) and posts both HTML pages
to fetchDrawResults, which parses them, inserts any missing draws and stores the
upcoming jackpot in next_draw.

It is now only a backup: the primary sync runs inside Supabase (pg_cron calls
fetchDrawResults, which reads Lotto Yashir). Until it is removed, the box cron keeps running hourly and skips Pais entirely once the jackpot for the upcoming
draw is stored, until that draw's sales close (Tue/Sat 22:45 Israel time).
"""
import datetime, json, sys, time, urllib.request, pathlib
from zoneinfo import ZoneInfo

HERE = pathlib.Path(__file__).resolve().parent
SECRET = (HERE / ".secret").read_text().strip()
ARCHIVE = "https://www.pais.co.il/lotto/archive.aspx"
LOTTO = "https://www.pais.co.il/lotto/"
FN = "https://mkzrxovaigxuhtuuwros.supabase.co/functions/v1/fetchDrawResults"
STATE = HERE / ".state.json"
IL = ZoneInfo("Asia/Jerusalem")
DRAW_DAYS = (1, 5)  # Python weekday(): Tuesday, Saturday
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"


def fetch(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "he-IL,he"})
    return urllib.request.urlopen(req, timeout=30).read().decode("utf-8", "replace")


def next_close(now: datetime.datetime) -> datetime.datetime:
    """The next draw's sales close (22:45 Israel time) at or after now."""
    for i in range(8):
        d = (now + datetime.timedelta(days=i)).date()
        close = datetime.datetime(d.year, d.month, d.day, 22, 45, tzinfo=IL)
        if d.weekday() in DRAW_DAYS and close > now:
            return close
    raise RuntimeError("no draw day found")


def main() -> int:
    now = datetime.datetime.now(IL)
    try:
        state = json.loads(STATE.read_text())
        if now < datetime.datetime.fromisoformat(state["valid_until"]):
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
    post = urllib.request.Request(
        FN,
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json", "Authorization": "Bearer " + SECRET},
        method="POST",
    )
    with urllib.request.urlopen(post, timeout=60) as resp:
        body = resp.read().decode()
        print(time.strftime("%F %T"), resp.status, body)
    try:
        if json.loads(body).get("jackpot", {}).get("stored"):
            STATE.write_text(json.dumps({"valid_until": next_close(now).isoformat()}))
    except ValueError:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
