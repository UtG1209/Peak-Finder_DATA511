#!/usr/bin/env python3
"""Build the terrain shading for the Explore map: one static image, so the browser never calls a tile service.

    .venv/bin/python pipeline/map_relief.py

Downloads Mapzen/AWS Terrain Tiles (Terrarium, no key, zoom 6) for the lower 48 into data/raw/terrarium/ (cached),
computes a hillshade (light from the north-west), keeps it only inside the US states from
app/public/data/us-states.topo.json, and writes app/public/map/us-relief.webp (+ us-relief.json with its corners).

The image is neutral where the ground is flat: a shadow is black with alpha, a highlight is white with alpha, so the
same file works on the dark and the light theme (the map sets the layer opacity per theme).
Sources named in the map's attribution: Mapzen/AWS Terrain Tiles (USGS, SRTM and others), US Census via us-atlas.
"""
from __future__ import annotations

import io
import json
import math
from pathlib import Path

import numpy as np
import requests
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "data" / "raw" / "terrarium"
OUT = ROOT / "app" / "public" / "map"
Z = 6
LON0, LON1, LAT0, LAT1 = -126.0, -65.5, 23.0, 50.5  # a little wider than the states
OUT_W = 1500
URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"


def tile_xy(lon: float, lat: float, z: int) -> tuple[float, float]:
    n = 2**z
    x = (lon + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return x, y


def tile_lonlat(x: float, y: float, z: int) -> tuple[float, float]:
    n = 2**z
    return x / n * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))


def get_tile(z: int, x: int, y: int) -> Image.Image:
    f = CACHE / f"{z}_{x}_{y}.png"
    if not f.exists():
        r = requests.get(URL.format(z=z, x=x, y=y), timeout=60)
        r.raise_for_status()
        CACHE.mkdir(parents=True, exist_ok=True)
        f.write_bytes(r.content)
    return Image.open(f).convert("RGB")


def states_polygons(path: Path) -> list[list[list[tuple[float, float]]]]:
    """Decode the TopoJSON states into rings of (lon, lat), lower 48 + DC only."""
    topo = json.loads(path.read_text())
    sx, sy = topo["transform"]["scale"]
    tx, ty = topo["transform"]["translate"]
    arcs = []
    for a in topo["arcs"]:
        x = y = 0
        pts = []
        for dx, dy in a:
            x += dx
            y += dy
            pts.append((x * sx + tx, y * sy + ty))
        arcs.append(pts)

    def ring(idx: list[int]) -> list[tuple[float, float]]:
        out: list[tuple[float, float]] = []
        for i in idx:
            pts = arcs[i] if i >= 0 else arcs[~i][::-1]
            out.extend(pts if not out else pts[1:])
        return out

    polys = []
    for g in topo["objects"]["states"]["geometries"]:
        if str(g.get("id")) in ("02", "15") or int(g.get("id", 0)) > 56:
            continue
        parts = g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]]
        for p in parts:
            polys.append([ring(r) for r in p])
    return polys


def main() -> None:
    x0, y0 = tile_xy(LON0, LAT1, Z)
    x1, y1 = tile_xy(LON1, LAT0, Z)
    xa, xb, ya, yb = math.floor(x0), math.floor(x1), math.floor(y0), math.floor(y1)
    print(f"tiles x {xa}..{xb}, y {ya}..{yb}: {(xb - xa + 1) * (yb - ya + 1)}")
    big = Image.new("RGB", ((xb - xa + 1) * 256, (yb - ya + 1) * 256))
    for x in range(xa, xb + 1):
        for y in range(ya, yb + 1):
            big.paste(get_tile(Z, x, y), ((x - xa) * 256, (y - ya) * 256))
    a = np.asarray(big, dtype=np.float64)
    elev = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    elev = np.maximum(elev, 0)
    h, w = elev.shape
    # smooth a little so the shading reads at country scale
    k = np.exp(-0.5 * (np.arange(-4, 5) / 1.5) ** 2)
    k /= k.sum()
    elev = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 4, mode="edge"), k, "valid"), 0, elev)
    elev = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 4, mode="edge"), k, "valid"), 1, elev)

    # metres per pixel on the ground, row by row (Web Mercator stretches with latitude)
    rows = np.arange(h)
    lat = np.array([tile_lonlat(0, ya + (r + 0.5) / 256, Z)[1] for r in rows])
    mpp = 156543.03392 / 2**Z * np.cos(np.radians(lat))[:, None]
    dzdy_south, dzdx = np.gradient(elev)
    dzdx = dzdx / mpp
    dzdy_north = -dzdy_south / mpp
    zf = 5.0  # vertical exaggeration: the country is big, the relief small
    nx, ny, nz = -zf * dzdx, -zf * dzdy_north, np.ones_like(elev)
    norm = np.sqrt(nx**2 + ny**2 + nz**2)
    az, alt = math.radians(315), math.radians(42)
    lx, ly, lz = math.sin(az) * math.cos(alt), math.cos(az) * math.cos(alt), math.sin(alt)
    shade = (nx * lx + ny * ly + nz * lz) / norm
    s = np.clip((shade - lz) * 2.6, -1, 1)  # 0 = flat ground

    rgba = np.zeros((h, w, 4), dtype=np.uint8)
    rgba[..., :3] = np.where(s[..., None] < 0, 0, 255)
    rgba[..., 3] = (np.abs(s) * 255).astype(np.uint8)

    # keep it inside the states
    mask = Image.new("L", (w, h), 0)
    dr = ImageDraw.Draw(mask)
    for poly in states_polygons(ROOT / "app" / "public" / "data" / "us-states.topo.json"):
        for i, r in enumerate(poly):
            px = [((tile_xy(lo, la, Z)[0] - xa) * 256, (tile_xy(lo, la, Z)[1] - ya) * 256) for lo, la in r]
            dr.polygon(px, fill=255 if i == 0 else 0)
    rgba[..., 3] = (rgba[..., 3].astype(np.float64) * (np.asarray(mask) / 255)).astype(np.uint8)

    # crop to the requested box, then scale down
    cx0, cx1 = int(round((x0 - xa) * 256)), int(round((x1 - xa) * 256))
    cy0, cy1 = int(round((y0 - ya) * 256)), int(round((y1 - ya) * 256))
    img = Image.fromarray(rgba, "RGBA").crop((cx0, cy0, cx1, cy1))
    img = img.resize((OUT_W, round(OUT_W * img.height / img.width)), Image.LANCZOS)
    OUT.mkdir(parents=True, exist_ok=True)
    img.save(OUT / "us-relief.webp", quality=60, alpha_quality=45, method=6)
    # corners (lon, lat): top-left, top-right, bottom-right, bottom-left, exactly the cropped box
    tl, br = tile_lonlat(xa + cx0 / 256, ya + cy0 / 256, Z), tile_lonlat(xa + cx1 / 256, ya + cy1 / 256, Z)
    corners = [[tl[0], tl[1]], [br[0], tl[1]], [br[0], br[1]], [tl[0], br[1]]]
    (OUT / "us-relief.json").write_text(json.dumps({"corners": corners, "source": "Mapzen/AWS Terrain Tiles, zoom 6"}, indent=1))
    print("wrote", OUT / "us-relief.webp", (OUT / "us-relief.webp").stat().st_size // 1024, "KB", img.size)


if __name__ == "__main__":
    main()
