#!/usr/bin/env python3
"""Sharper terrain imagery on the walk pages (text patch, no tile step).

Most walk pages draw imagery only up to z14 (about 6 m a pixel at 48 N) and stretch it. At the walk's camera zoom (about 14.8 with a tilt) the
near ground wants z15 to z16, so it looked blurry, even though the z15 and z16 tiles along the route are already in each walk folder.
This adds one more raster layer on top of the z14 one: z15 to z16, limited to the tiled corridor (bounds CORE). Where a z15/16 tile does not exist
(404, outside the corridor) the z14 layer under it shows, so there are no black gaps. The three original walks already do this. Safe to run twice.
Usage: python3 pipeline/walks/patch_walk_sharp_imagery.py [--check]
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = "imgHigh: { type: 'raster', tileSize: 256, minzoom: 14, maxzoom: 14, bounds: MID, tiles: [base + 'img/{z}/{x}/{y}.jpg'] },"
SRC_NEW = SRC + "\n      imgNear: { type: 'raster', tileSize: 256, minzoom: 15, maxzoom: 16, bounds: CORE, tiles: [base + 'img/{z}/{x}/{y}.jpg'] },"
LAYER = "{ id: 'imgHigh', type: 'raster', source: 'imgHigh', paint: { 'raster-fade-duration': 0, 'raster-saturation': 0.38, 'raster-contrast': 0.0, 'raster-brightness-min': 0.03, 'raster-hue-rotate': -4 } },"
LAYER_NEW = LAYER + "\n      " + LAYER.replace("imgHigh", "imgNear")
IDS = "['imgLow', 'imgMid', 'imgHigh']"
IDS_NEW = "['imgLow', 'imgMid', 'imgHigh', 'imgNear']"
MARK = "imgNear: {"


def main() -> int:
    check = "--check" in sys.argv
    files = sorted(ROOT.glob("walks/*/index.html"))  # the kit template is patched by hand
    bad = 0
    for f in files:
        s = f.read_text(encoding="utf-8")
        rel = f.relative_to(ROOT)
        if MARK in s:
            continue
        if "minzoom: 15, maxzoom: 16, bounds: CORE" in s.split("imgHigh:")[1][:120]:
            continue  # the original walks already serve z15 to z16 in imgHigh
        if SRC not in s or LAYER not in s or IDS not in s:
            print(f"SKIP (pattern not found): {rel}")
            bad += 1
            continue
        if check:
            print(f"NEEDS PATCH: {rel}")
            bad += 1
            continue
        f.write_text(s.replace(SRC, SRC_NEW).replace(LAYER, LAYER_NEW).replace(IDS, IDS_NEW), encoding="utf-8")
        print(f"patched {rel}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
