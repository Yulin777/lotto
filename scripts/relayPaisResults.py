#!/usr/bin/env python3
"""Relay Pais Lotto results into Supabase.

Pais drops connections from Supabase's network, so the fetchDrawResults Edge
Function cannot download results itself. This script (run from a network that
can reach Pais, e.g. an Israeli IP) downloads the Pais archive page and posts
the HTML to fetchDrawResults, which parses it and inserts any missing draws.
"""
import json, sys, time, urllib.request, pathlib

HERE = pathlib.Path(__file__).resolve().parent
SECRET = (HERE / ".secret").read_text().strip()
ARCHIVE = "https://www.pais.co.il/lotto/archive.aspx"
FN = "https://mkzrxovaigxuhtuuwros.supabase.co/functions/v1/fetchDrawResults"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"

def main() -> int:
    req = urllib.request.Request(ARCHIVE, headers={"User-Agent": UA, "Accept-Language": "he-IL,he"})
    html = urllib.request.urlopen(req, timeout=30).read().decode("utf-8", "replace")
    if '"@type": "Event"' not in html and '"@type":"Event"' not in html:
        print(time.strftime("%F %T"), "archive page has no draw events", file=sys.stderr)
        return 1
    post = urllib.request.Request(
        FN,
        data=json.dumps({"html": html}).encode(),
        headers={"Content-Type": "application/json", "Authorization": "Bearer " + SECRET},
        method="POST",
    )
    with urllib.request.urlopen(post, timeout=60) as resp:
        print(time.strftime("%F %T"), resp.status, resp.read().decode())
    return 0

if __name__ == "__main__":
    sys.exit(main())
