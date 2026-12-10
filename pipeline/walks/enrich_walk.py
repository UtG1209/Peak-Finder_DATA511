#!/usr/bin/env python3
"""Add sharper tiles to a FINISHED walk without touching its route (additive only: no s2/s3 re-run, no file is replaced).

  python3 pipeline/walks/enrich_walk.py <walk_id> [--dry-run] [--only imgwide]

Steps (same sources as kit step s2, converted like optimize_walk.py):
  dem14    AWS Terrarium elevation z14 over the whole WIDE box (the page served z13 at most). Lossless WebP, checked pixel-exact.
           Page patch: dem and demHs maxzoom 13 -> 14. If the server lacks any z14 tile the step stops (a hole drops to sea level).
  imgwide  USGS imagery z13-z14 over the whole WIDE box (was MID only) and z15-z16 over the whole CORE box (was the route corridor only).
           Sharper middle distance in tilted views and no more 404s for z15-z16 tiles outside the corridor.
           Page patch: imgMid and imgHigh bounds MID -> WIDE. JPEGs are copied byte for byte, as s5 does.
Pilot on old_rag (2026-12-09): dem14 +2.9 MB, imgwide +5.5 MB. z17 imagery is not a step: the USGS service stops at z16 (z17 is 404).

Downloads are cached in data/raw/walk_tiles/<walk_id>/ (gitignored); a tile already in the walk is never downloaded or overwritten.
Running it twice changes nothing. A tile the server does not have is skipped; MapLibre then shows the layer under it.
"""
from __future__ import annotations

import argparse
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "pipeline" / "trail_kit" / "pipeline"))
from common import DEM_URL, IMG_URL, http_get, tiles_in_bbox  # noqa: E402
from optimize_walk import convert_dem  # noqa: E402

WALKS = ROOT / "walks"
CACHE = ROOT / "data" / "raw" / "walk_tiles"

# step -> (kind, tile plan per box, [(old, new) page patches])
STEPS = {
    "dem14": (
        "dem", {"WIDE": (14,)},
        [("minzoom: 10, maxzoom: 13, bounds: WIDE, tiles: [base + 'dem/", "minzoom: 10, maxzoom: 14, bounds: WIDE, tiles: [base + 'dem/")],
    ),
    "imgwide": (
        "img",
        {"WIDE": (13, 14), "CORE": (15, 16)},
        [("minzoom: 13, maxzoom: 14, bounds: MID,", "minzoom: 13, maxzoom: 14, bounds: WIDE,"),
         ("minzoom: 14, maxzoom: 14, bounds: MID,", "minzoom: 14, maxzoom: 14, bounds: WIDE,")],
    ),
}


def page_bounds(html: str) -> dict[str, list[float]]:
    """The WIDE, MID and CORE boxes the page serves, read from its own constants."""
    out = {}
    for name in ("WIDE", "MID", "CORE"):
        m = re.search(rf"const {name} = \[([^\]]+)\];", html)
        if not m:
            raise SystemExit(f"page has no const {name}")
        out[name] = [float(v) for v in m.group(1).split(",")]
    return out


def plan(bounds: dict, step: str) -> list[tuple[int, int, int]]:
    _, boxes, _ = STEPS[step]
    return sorted({t for box, zooms in boxes.items() for z in zooms for t in tiles_in_bbox(bounds[box], z)})


def patch_page(html: str, step: str) -> tuple[str, int]:
    """Apply the step's text patches. Returns (html, number changed). Already patched -> 0; pattern missing -> SystemExit."""
    n = 0
    for old, new in STEPS[step][2]:
        if new in html:
            continue
        if html.count(old) != (2 if "dem/" in old else 1):  # dem and demHs share one template
            raise SystemExit(f"{step}: expected one '{old}' in the page, found {html.count(old)}")
        html, n = html.replace(old, new), n + 1
    return html, n


EXT = {"img": "jpg", "dem": "webp"}   # as served by the page
MAGIC = {"img": b"\xff\xd8", "dem": b"\x89PNG"}


def tile_path(root: Path, kind: str, tile, ext: str) -> Path:
    z, x, y = tile
    return root / kind / str(z) / str(x) / f"{y}.{ext}"


def fetch(kind: str, tile, cache: Path) -> Path | None:
    """Download once into the cache (raw bytes as the server sends them)."""
    z, x, y = tile
    p = tile_path(cache, kind, tile, "jpg" if kind == "img" else "png")
    if not p.exists():
        r = http_get((IMG_URL if kind == "img" else DEM_URL).format(z=z, x=x, y=y))
        if r.status_code != 200 or len(r.content) < 200 or not r.content.startswith(MAGIC[kind]):
            return None
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(r.content)
    return p


def served_bytes(kind: str, src: Path) -> bytes:
    """Imagery is copied byte for byte (as s5 does); elevation becomes lossless WebP, checked pixel-exact (as optimize_walk.py does)."""
    if kind == "img":
        return src.read_bytes()
    b, exact = convert_dem(src)
    if exact != 1.0:
        raise SystemExit(f"elevation tile {src} did not survive lossless WebP")
    return b


def run(walk_id: str, steps: list[str], dry_run: bool) -> int:
    walk = WALKS / walk_id
    page = walk / "index.html"
    html = page.read_text(encoding="utf-8")
    bounds = page_bounds(html)
    added = 0
    for step in steps:
        kind = STEPS[step][0]
        todo = [t for t in plan(bounds, step) if not tile_path(walk, kind, t, EXT[kind]).exists()]
        print(f"[{step}] {len(todo)} tiles to add")
        if dry_run:
            continue
        with ThreadPoolExecutor(max_workers=8) as ex:
            got = list(ex.map(lambda t: fetch(kind, t, CACHE / walk_id), todo))
        if kind == "dem" and None in got:
            # MapLibre drops a missing terrain tile to sea level, so a hole is worse than no step
            raise SystemExit(f"[{step}] server had no elevation for {got.count(None)} tile(s); nothing changed")
        for t, src in zip(todo, got):
            if src is None:
                continue
            dst = tile_path(walk, kind, t, EXT[kind])
            dst.parent.mkdir(parents=True, exist_ok=True)
            b = served_bytes(kind, src)
            dst.write_bytes(b)
            added += len(b)
        print(f"[{step}] added {sum(g is not None for g in got)}, server had no tile for {sum(g is None for g in got)}")
        html, n = patch_page(html, step)
        print(f"[{step}] page: {n} patch(es)")
    if not dry_run:
        page.write_text(html, encoding="utf-8")
        print(f"added {added / 1e6:.2f} MB")
    return 0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("walk_id")
    ap.add_argument("--dry-run", action="store_true", help="list what would be added, change nothing")
    ap.add_argument("--only", choices=sorted(STEPS), help="run one step (default: all)")
    a = ap.parse_args(argv)
    if not (WALKS / a.walk_id / "index.html").exists():
        raise SystemExit(f"no walk walks/{a.walk_id}/index.html")
    return run(a.walk_id, [a.only] if a.only else list(STEPS), a.dry_run)


if __name__ == "__main__":
    sys.exit(main())
