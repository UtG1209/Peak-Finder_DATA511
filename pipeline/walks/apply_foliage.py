"""Apply the data-driven summer and autumn look (pipeline/walks/foliage.json) to ONE finished walk.

  python pipeline/walks/apply_foliage.py <walk_id> --check     text-only: does the walk already match foliage.json? (exit 1 if not)
  python pipeline/walks/apply_foliage.py <walk_id> --dry-run   computes everything (tiles in memory), prints the plan and sizes, writes nothing
  python pipeline/walks/apply_foliage.py <walk_id>             applies it   (add --force for the hand-tuned walks in HAND_TUNED)

What "apply" changes, and nothing else:
  1. walks/<id>/season/{summer,autumn}/12/x/y.webp  tint overlays drawn by the kit's s6 functions from the walk's OWN shipped
     z12 imagery (img/12/*.jpg) and lossless DEM (dem/12, dem/13 *.webp), lossless WebP like optimize_walk.py. No download,
     no s2/s3. A season whose tint is below the floor gets no overlay; an old overlay folder for it is removed.
  2. walks/<id>/index.html  the summer and autumn entries of the one-line `const SEASONS = {...};` (overlay flag and paint);
     sky, shade, labels, other seasons and all other text untouched.
  3. pipeline/trail_kit/trails/<kit_trail>.json  seasons.map.summer/autumn, so a later s5/s6 rebuild keeps the same look;
     and "foliage": true in pipeline/walks/specs/<id>.json when the walk has a spec (make_config.py then reproduces it).
It refuses to write when the walk would go over the manifest size budget (legacy walks: warns). Idempotent: a second run
changes nothing (same seeds as s6, so the same pixels). Tiles need numpy, pillow and scipy (the repo .venv); --check does not.
"""
import json
import re
import shutil
import sys
from pathlib import Path

import foliage

ROOT = foliage.ROOT
WALKS = ROOT / "walks"
KIT = ROOT / "pipeline" / "trail_kit"
SPECS = ROOT / "pipeline" / "walks" / "specs"
SEASONS_RE = re.compile(r"^const SEASONS = (\{.*?\});(?= //|$)", re.M)  # one line, an optional trailing comment
TINTED = ("summer", "autumn")
HAND_TUNED = {"angels_landing", "north_cascades"}  # summer/autumn tints tuned by eye in the original build: --force to replace


def paint_for(walk_id):
    e = json.loads(foliage.OUT.read_text())["walks"].get(walk_id)
    return e.get("paint") if e else None


def page_seasons(html):
    m = SEASONS_RE.search(html)
    if not m:
        raise SystemExit("no one-line `const SEASONS = {...};` in the page")
    return json.loads(m.group(1))


def patch_seasons(html, paint):
    """The page with summer/autumn overlay flag and paint from `paint`; everything else byte-identical. Pure."""
    s = page_seasons(html)
    for name in TINTED:
        s["map"][name]["overlay"] = "band_m" in paint[name]
        s["map"][name]["paint"] = paint[name]["paint"]
    m = SEASONS_RE.search(html)
    return html[:m.start(1)] + json.dumps(s, separators=(",", ":")) + html[m.end(1):]


def kit_config(walk_id):
    trail = json.loads((WALKS / "manifest.json").read_text())["walks"][walk_id]["kit_trail"]
    return KIT / "trails" / f"{trail}.json"


def check(walk_id):
    """Problems (list of str) between the walk and foliage.json. Text and file presence only."""
    paint = paint_for(walk_id)
    if not paint:
        return [f"{walk_id}: no paint in foliage.json (land cover missing): nothing to apply"]
    wdir, out = WALKS / walk_id, []
    html = (wdir / "index.html").read_text(encoding="utf-8")
    if patch_seasons(html, paint) != html:
        out.append("page SEASONS summer/autumn differ from foliage.json")
    cfg = kit_config(walk_id)
    if cfg.exists():
        m = json.loads(cfg.read_text())["seasons"]["map"]
        if any(foliage.apply_season(m[n], paint[n]) != m[n] for n in TINTED):
            out.append(f"{cfg.relative_to(ROOT)} summer/autumn differ from foliage.json")
    spec = SPECS / f"{walk_id}.json"
    if spec.exists() and not json.loads(spec.read_text()).get("foliage"):
        out.append(f"{spec.relative_to(ROOT)} has no \"foliage\": true")
    for n in TINTED:
        tiles = list((wdir / "season" / n).rglob("*.webp")) if (wdir / "season" / n).exists() else []
        if "band_m" in paint[n] and not tiles:
            out.append(f"{n} needs overlay tiles: season/{n}/ is empty")
        if "band_m" not in paint[n] and tiles:
            out.append(f"{n} has no tint but season/{n}/ still holds {len(tiles)} tiles")
    return out


def make_tiles(wdir, season_index, p):
    """{relative path: lossless WebP bytes} for one tinted season, drawn as s6_season_tiles.py does."""
    sys.path.insert(0, str(KIT / "pipeline"))
    import numpy as np
    from PIL import Image
    import common
    import s6_season_tiles as s6
    from optimize_walk import webp
    html = (wdir / "index.html").read_text(encoding="utf-8")
    wide = json.loads(re.search(r"const WIDE = (\[.*?\]);", html).group(1))
    tiles = common.tiles_in_bbox(wide, 12)
    e, x0, y0, nx, ny = s6.load_dem(wdir, tiles, ext="webp")
    veg = s6.vegetation(s6.load_img(wdir, x0, y0, nx, ny))
    rgb, alpha = s6.tint_layer(e, veg, np.random.default_rng(100 + season_index), p)
    im = Image.fromarray(np.dstack([rgb, alpha * 255]).astype(np.uint8), "RGBA").resize((nx * s6.OUT_PX, ny * s6.OUT_PX), Image.LANCZOS)
    out = {}
    for z, x, y in tiles:
        tile = im.crop(((x - x0) * s6.OUT_PX, (y - y0) * s6.OUT_PX, (x - x0 + 1) * s6.OUT_PX, (y - y0 + 1) * s6.OUT_PX))
        out[f"season/{p['_name']}/{z}/{x}/{y}.webp"] = webp(tile, lossless=True, quality=100)
    print(f"  {p['_name']}: {len(out)} tiles, {sum(map(len, out.values())) / 1048576:.2f} MB, mean cover {float(alpha.mean()):.1%}, "
          f"vegetated share {float((veg > 0.3).mean()):.0%}")
    return out


def dir_bytes(d):
    return sum(f.stat().st_size for f in d.rglob("*") if f.is_file()) if d.exists() else 0


def apply(walk_id, dry=False, force=False):
    paint = paint_for(walk_id)
    if not paint:
        raise SystemExit(f"{walk_id}: no paint in foliage.json: run foliage.py first (or the walk keeps its look)")
    if walk_id in HAND_TUNED and not force:
        raise SystemExit(f"{walk_id}: summer/autumn were tuned by eye in the original build; pass --force to replace them")
    wdir = WALKS / walk_id
    html = (wdir / "index.html").read_text(encoding="utf-8")
    order = list(page_seasons(html)["map"])  # s6 seeds each season by its index in the config's map
    new_tiles, removed = {}, 0
    for n in TINTED:
        removed += dir_bytes(wdir / "season" / n)
        if "band_m" in paint[n]:
            new_tiles.update(make_tiles(wdir, order.index(n), {**paint[n], "_name": n}))
        print(f"  {n}: alpha {paint[n]['alpha']}, " + (f"band {paint[n]['band_m']} m, colours {paint[n]['colour_a']}..{paint[n]['colour_b']}"
                                                       if "band_m" in paint[n] else "no tint (grading only)") + f", paint {paint[n]['paint']}")
    m = json.loads((WALKS / "manifest.json").read_text())
    budget, legacy = m.get("size_budget_mb", 30), m["walks"][walk_id].get("legacy")
    after = dir_bytes(wdir) - removed + sum(map(len, new_tiles.values()))
    msg = f"  size {dir_bytes(wdir) / 1048576:.1f} MB -> {after / 1048576:.1f} MB (budget {budget} MB{', legacy: exempt' if legacy else ''})"
    print(msg)
    if after > budget * 1048576 and not legacy:
        raise SystemExit("FAIL: over the size budget, nothing written")
    if dry:
        print("  dry run: nothing written")
        return
    for n in TINTED:
        if (wdir / "season" / n).exists():
            shutil.rmtree(wdir / "season" / n)
    for rel, b in new_tiles.items():
        (wdir / rel).parent.mkdir(parents=True, exist_ok=True)
        (wdir / rel).write_bytes(b)
    (wdir / "index.html").write_text(patch_seasons(html, paint), encoding="utf-8")
    cfg = kit_config(walk_id)
    if cfg.exists():
        c = json.loads(cfg.read_text())
        for n in TINTED:
            c["seasons"]["map"][n] = foliage.apply_season(c["seasons"]["map"][n], paint[n])
        cfg.write_text(json.dumps(c, indent=2, ensure_ascii=False) + "\n")
    spec = SPECS / f"{walk_id}.json"
    if spec.exists():
        s = json.loads(spec.read_text())
        if not s.get("foliage"):
            s["foliage"] = True
            spec.write_text(json.dumps(s, indent=2, ensure_ascii=False) + "\n")
    print(f"  applied; now run: python pipeline/walks/build_walk.py --verify-all, and screenshot summer vs autumn")


def main(argv):
    ids = [a for a in argv if not a.startswith("--")]
    if len(ids) != 1:
        raise SystemExit(__doc__)
    w = ids[0]
    if "--check" in argv:
        probs = check(w)
        print(f"{w}: " + ("matches foliage.json" if not probs else "; ".join(probs)))
        return 1 if probs else 0
    print(w)
    apply(w, dry="--dry-run" in argv, force="--force" in argv)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
