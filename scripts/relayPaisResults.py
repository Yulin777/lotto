#!/usr/bin/env python3
"""Relay Pais Lotto results and the upcoming jackpot into Supabase.

Pais drops connections from Supabase's network, so the fetchDrawResults Edge
Function cannot download Pais pages itself. This script (run from a network that
can reach Pais, e.g. an Israeli IP) downloads the Pais archive page and the
Lotto page (which announces the next draw's jackpot) and posts both HTML pages
to fetchDrawResults, which parses them, inserts any missing draws and stores the
upcoming jackpot in next_draw.
"""
import json, sys, time, urllib.request, pathlib

HERE = pathlib.Path(__file__).resolve().parent
SECRET = (HERE / ".secret").read_text().strip()
ARCHIVE = "https://www.pais.co.il/lotto/archive.aspx"
LOTTO = "https://www.pais.co.il/lotto/"
FN = "https://mkzrxovaigxuhtuuwros.supabase.co/functions/v1/fetchDrawResults"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"


def fetch(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "he-IL,he"})
    return urllib.request.urlopen(req, timeout=30).read().decode("utf-8", "replace")


def main() -> int:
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
        print(time.strftime("%F %T"), resp.status, resp.read().decode())
    return 0


if __name__ == "__main__":
    sys.exit(main())
