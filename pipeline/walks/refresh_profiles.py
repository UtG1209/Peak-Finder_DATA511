#!/usr/bin/env python3
"""Rewrite walks/<walk>/profile.json from the finished walk pages (no network, no tiles, no BUILD_REPORT).
Then: python3 pipeline/profiles.py --no-download   (copies them to app/public/data/profiles)."""
import json

import build_walk as bw

for walk_id, entry in bw.load_manifest()["walks"].items():
    hike = bw.load_hike(entry["hike_id"])
    html = (bw.WALKS / walk_id / "index.html").read_text(encoding="utf-8")
    profile = bw.parse_profile(html)
    cfg = bw.load_json(bw.KIT / "trails" / f"{entry['kit_trail']}.json")
    out = bw.profile_json(walk_id, cfg, bw.route_summary(profile), profile, hike)
    (bw.WALKS / walk_id / "profile.json").write_text(json.dumps(out, separators=(",", ":")) + "\n", encoding="utf-8")
    print(walk_id, len(out["checkpoints"]), "checkpoints")
