#!/usr/bin/env python3
"""Download the Commons photos in stop_photos.json (900 px wide) to app/public/stop-photos/ and write credits.json
(author, licence, page) there. Only Public domain, CC0, CC BY and CC BY-SA are accepted. Needs network."""
import json, re, time
from pathlib import Path
import requests

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / "app" / "public" / "stop-photos"
OK = re.compile(r"^(Public domain|CC0|CC BY(-SA)? [\d.]+)$")
H = {"User-Agent": "PeakFinderPhotos/1.0 (course project)"}

def get(url, **kw):  # Commons rate-limits bursts: wait and retry
    for wait in (5, 20, 60, 120):
        r = requests.get(url, headers=H, **kw)
        if r.status_code == 200 and (kw.get("params") is None or r.text.startswith("{")):
            return r
        time.sleep(wait)
    raise SystemExit(f"giving up on {url}")


OUT.mkdir(parents=True, exist_ok=True)
credits = {}
for key, title in json.loads((HERE / "stop_photos.json").read_text())["photos"].items():
    r = get("https://commons.wikimedia.org/w/api.php", params=dict(
        action="query", titles="File:" + title, prop="imageinfo", iiprop="extmetadata|url", iiurlwidth=900, format="json")).json()
    info = next(iter(r["query"]["pages"].values()))["imageinfo"][0]
    m = info["extmetadata"]
    lic = m["LicenseShortName"]["value"]
    if not OK.match(lic):
        raise SystemExit(f"{title}: licence {lic!r} not allowed")
    (OUT / f"{key}.jpg").write_bytes(get(info["thumburl"]).content)
    credits[key] = {"title": title, "author": re.sub(r"<[^>]+>", "", m.get("Artist", {}).get("value", "")).strip(),
                    "license": lic, "license_url": m.get("LicenseUrl", {}).get("value", ""), "page": info["descriptionurl"]}
    print(key, lic, credits[key]["author"]); time.sleep(3)
(OUT / "credits.json").write_text(json.dumps(credits, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
