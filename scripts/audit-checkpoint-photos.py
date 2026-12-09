#!/usr/bin/env python3
"""Per hike: checkpoints with a photo / total, the missing ones, and whether each photo file exists and is credited on its walk page."""
import json, pathlib
R = pathlib.Path(__file__).resolve().parent.parent
tot = got = 0
for f in sorted((R / "app/public/data/profiles").glob("*.json")):
    cps = json.loads(f.read_text())["checkpoints"]
    walk = next((cp["photo"].split("/")[1] for cp in cps if cp["photo"] and cp["photo"].startswith("walks/")), None)
    stops = json.loads((R / "app/public/stop-photos/credits.json").read_text())
    html = (R / "walks" / walk / "index.html").read_text() if walk else ""
    miss = [cp["name"] for cp in cps if not cp["photo"]]
    def ok(ph):
        if ph.startswith("stop-photos/"):
            return (R / "app/public" / ph).is_file() and ph.split("/")[-1][:-4] in stops
        return (R / ph).is_file() and ph.split("/")[-1] in html and "commons.wikimedia.org" in html
    bad = [cp["photo"] for cp in cps if cp["photo"] and not ok(cp["photo"])]
    tot += len(cps); got += len(cps) - len(miss)
    print(f"{f.stem:32} {len(cps)-len(miss)}/{len(cps)} missing={miss} bad={bad}")
print(f"TOTAL {got}/{tot}")
