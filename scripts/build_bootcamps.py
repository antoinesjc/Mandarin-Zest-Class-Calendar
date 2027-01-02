#!/usr/bin/env python3
"""
Build bootcamps.json (read by the app) from the bootcamps table the website uses
(Supabase public.site_bootcamps, edited on the website dashboard > Bootcamps).

Only bootcamps that aren't hidden are public, so the public (publishable) key is enough.
"url" stays https://www.mandarinzest.com/<slug>: the app keys rewards, requests and
purchases on it, and that address redirects to the bootcamp's page.

Usage:  python scripts/build_bootcamps.py
"""
import json
import sys
import urllib.request
from datetime import date
from pathlib import Path

SUPABASE = "https://eypehvhcqzhwssydvrhn.supabase.co"
KEY = "sb_publishable_sFnX5WLyN96IvLDDRY96mw_6dJaG6BG"  # public key, read-only through row security
SITE = "https://www.mandarinzest.com"
OUTPUT = Path(__file__).resolve().parent.parent / "bootcamps.json"


def money(cur, n):
    if n is None or n == "":
        return ""
    n = float(n)
    return f"{cur or 'US$'}{int(n) if n == int(n) else n}"


def main():
    req = urllib.request.Request(f"{SUPABASE}/rest/v1/site_bootcamps?select=*&order=sort",
                                 headers={"apikey": KEY, "Authorization": f"Bearer {KEY}", "User-Agent": "mz-bootcamps-sync"})
    rows = json.load(urllib.request.urlopen(req, timeout=30))
    if not rows:
        sys.exit("No bootcamps came back; keeping the old bootcamps.json.")
    items = []
    for b in rows:
        status = (b.get("status") or "").lower()
        if status in ("hidden", "past"):
            continue
        cur = b.get("currency") or "US$"
        img = b.get("image") or ""
        if img.startswith("/"):
            img = SITE + img
        start = b.get("start_date") or ""
        dates = b.get("dates_label") or ""
        items.append({
            "url": f"{SITE}/{b['slug']}",
            "page": f"{SITE}/bootcamps/{b['slug']}",
            "title": b.get("title") or b["slug"],
            "summary": b.get("summary") or "",
            "image": img,
            "dates": dates,
            "time": b.get("time_label") or "",
            "format": b.get("format") or "",
            "level": b.get("level") or "",
            "group": b.get("group_size") or "",
            "status": "Waitlist" if status == "waitlist" else "",
            "month": "" if start else dates,
            "start": start,
            "datesTbd": not dates,
            "early": money(cur, b.get("early_price")),
            "earlyEnds": b.get("early_ends") or "",
            "price": money(cur, b.get("regular_price")),
            "club": money(cur, b.get("club_price")),
            "signupBy": b.get("signup_by") or "",
        })
        it = items[-1]
        print(f"  {it['title']}: {it['dates'] or 'TBD'} · {it['early'] or '-'}/{it['price'] or '-'}/{it['club'] or '-'} · {status}")
    items.sort(key=lambda x: (x["start"] or "9999", x["title"]))
    OUTPUT.write_text(json.dumps({"bootcamps": items}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"Wrote {len(items)} bootcamps")


if __name__ == "__main__":
    main()
