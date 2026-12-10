"""Season colours for the 3D walks from foliage data: what grows along each trail and how much it greens and browns.

For every walk in walks/manifest.json, over the scene the walk page shows (its MID box, const MID = [w, s, e, n],
decided 2026-12-09: the 300 m route corridor missed the hardwoods seen from the trail, e.g. the Smokies' lower slopes):
  1. Land cover in the MID box: USGS NLCD 2021 (MRLC WCS, no key, 30 m), one small GeoTIFF per walk.
     Elevation of the forest pixels (from the walk's own shipped DEM tiles, walks/<id>/dem/12) -> band_m (5th..95th pct).
  2. Typical monthly greenness: NASA MODIS MOD13Q1 NDVI (250 m, 16-day) from the ORNL DAAC REST API (no key),
     the same MID box, 2015-2024 without 2020 (as the rest of the app's data). Pixels whose centre is in the box kept.
  2b. Typical peak-colour date: NASA MODIS MCD12Q2 (500 m, yearly) MidGreendown and Dormancy, same API, box and years;
     autumn greenness is read midway between them (October only where MCD12Q2 finds no seasonal cycle).
  3. season_paint(): the summer and autumn tint and colour grading for the walk's SEASONS block (pure, tested).
Writes pipeline/walks/foliage.json (committed) so make_config.py and apply_foliage.py need no network.
Downloads are cached in data/raw/foliage/ (gitignored); the browser never calls these APIs.

Run (needs numpy and pillow, e.g. the repo .venv):  python pipeline/walks/foliage.py [walk_id ...]  [--offline]
The module's top level is standard library only, so make_config.py and the walks unit tests can import it.
"""
import json
import math
import re
import statistics
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WALKS = ROOT / "walks"
RAW = ROOT / "data" / "raw" / "foliage"
OUT = Path(__file__).resolve().parent / "foliage.json"

YEARS = [y for y in range(2015, 2025) if y != 2020]  # typical years, 2020 out (Covid), as everywhere in the app
NLCD_WCS = "https://www.mrlc.gov/geoserver/mrlc_download/wcs"
NLCD_COVERAGE = "mrlc_download__NLCD_2021_Land_Cover_L48"
MODIS_API = "https://modis.ornl.gov/rst/api/v1/MOD13Q1"
MODIS_BAND = "250m_16_days_NDVI"
MODIS_FILL = -3000
PHENO_API = "https://modis.ornl.gov/rst/api/v1/MCD12Q2"
# First green cycle of each year. MCD12Q2 user guide: Senescence = EVI2 last at 90% of the cycle's amplitude, MidGreendown
# = 50%, Dormancy = 15% (canopy mostly bare). Leaves are in colour after half the green is gone and before they are down.
PHENO_BANDS = ("Senescence.Num_Modes_01", "MidGreendown.Num_Modes_01", "Dormancy.Num_Modes_01")
PHENO_FILL = 32767
SINU_R = 6371007.181  # MODIS sinusoidal sphere radius (m)
UA = {"User-Agent": "peak-finder-pipeline/1.0 (course project; cached one-time download)"}

SOURCES = {
    "nlcd": {"name": "USGS NLCD 2021 Land Cover (MRLC WCS), 30 m, public domain",
             "url": "https://www.mrlc.gov/data-services-page"},
    "modis": {"name": "NASA MODIS MOD13Q1 v061 NDVI, 250 m 16-day, via ORNL DAAC TESViS REST API",
              "url": "https://modis.ornl.gov/data/modis_webservice.html"},
    "pheno": {"name": "NASA MODIS MCD12Q2 v061 Land Cover Dynamics (MidGreendown, Dormancy), 500 m yearly, via ORNL DAAC TESViS REST API",
              "url": "https://lpdaac.usgs.gov/products/mcd12q2v061/"},
}

# NLCD class codes
CLASSES = {11: "water", 12: "snow_ice", 21: "developed", 22: "developed", 23: "developed", 24: "developed",
           31: "barren", 41: "deciduous", 42: "evergreen", 43: "mixed", 52: "shrub", 71: "grass",
           81: "pasture_crops", 82: "pasture_crops", 90: "woody_wetland", 95: "herb_wetland"}
FOREST = {41, 42, 43, 90}
VEGETATED = FOREST | {52, 71, 95}

# Paint constants. Tints stay light (trail kit LESSONS_LEARNED 11: alpha 0.3 was right, 0.5+ turned slopes muddy).
ALPHA_CAP = 0.3
ALPHA_FLOOR = 0.05          # below this a season draws no overlay, only colour grading
DROP_FULL = 0.25            # a summer-to-October NDVI drop of 25% counts as a full deciduous colour change
EAST_OF_LON = -100.0        # the 100th meridian: east = maple/oak/hickory hardwoods, west = aspen/cottonwood
SUMMER_COLOURS = ([70, 105, 45], [115, 140, 60])         # the kit's tested muted olive greens
AUTUMN_EAST = ([205, 100, 35], [238, 150, 55])            # orange-red (maple, oak, hickory)
AUTUMN_WEST = ([220, 180, 60], [240, 205, 90])            # yellow (aspen, cottonwood)
TINT_KEYS = ("band_m", "colour_a", "colour_b", "alpha")


def clamp(x, lo, hi):
    return max(lo, min(hi, x))


def season_paint(lc, ndvi, band_m, lon):
    """Summer and autumn {alpha, paint[, band_m, colour_a, colour_b]} from one walk's numbers. Pure.

    lc: {"forest_share", "decid_share"}; ndvi: {"summer", "autumn", "drop"} or None (missing); band_m: [lo, hi] or None;
    lon: the route's mean longitude (picks the autumn hue).
    Summer: alpha = 0.35 x (NDVI_summer - 0.2) / 0.6, capped 0.3; hue +8 only with >= 30% forest (never green red rock);
            saturation +0.04 .. +0.12 by the same greenness.
    Autumn: alpha = 0.35 x deciduous share x (drop / 0.25), capped 0.3; orange-red east of 100 W, yellow west;
            saturation +0.06 .. +0.18 by deciduous share (full at 50%); hue 0. drop is measured at the walk's own
            peak-colour date (midway MCD12Q2 MidGreendown to Dormancy), October only where MCD12Q2 finds no cycle (ndvi_summary).
    Below alpha 0.05 (or no band or no NDVI) the season gets no tint, only the colour grading; an untinted autumn is
    never graded more saturated than summer (it would only make the summer greens look stronger).
    """
    forest, decid = lc["forest_share"], lc["decid_share"]
    if ndvi is None:  # no greenness data: say nothing new, grade like the kit default without tint
        k, drop = 0.0, 0.0
    else:
        k, drop = clamp((ndvi["summer"] - 0.2) / 0.6, 0, 1), ndvi["drop"]
    grade = {"contrast": 0.0, "brightness_min": 0.03, "brightness_max": 1.0}
    summer = {"alpha": round(min(ALPHA_CAP, 0.35 * k), 3),
              "paint": {"saturation": round(0.04 + 0.08 * k, 3), **grade, "hue": 8 if forest >= 0.3 else 0}}
    autumn = {"alpha": round(min(ALPHA_CAP, 0.35 * decid * drop / DROP_FULL), 3),
              "paint": {"saturation": round(0.06 + 0.12 * min(1.0, decid / 0.5), 3), **grade, "hue": 0}}
    autumn_colours = AUTUMN_EAST if lon > EAST_OF_LON else AUTUMN_WEST
    for season, colours in ((summer, SUMMER_COLOURS), (autumn, autumn_colours)):
        if season["alpha"] >= ALPHA_FLOOR and band_m:
            season.update(band_m=list(band_m), colour_a=list(colours[0]), colour_b=list(colours[1]))
        else:
            season["alpha"] = 0
    if not autumn["alpha"]:
        autumn["paint"]["saturation"] = min(autumn["paint"]["saturation"], summer["paint"]["saturation"])
    return {"summer": summer, "autumn": autumn}


def apply_season(old, new):
    """A kit-config season entry with the foliage tint and grading in place of the old ones; sky and shade kept."""
    out = {k: v for k, v in old.items() if k not in TINT_KEYS}
    out.update(json.loads(json.dumps(new)))
    return out


def shares(counts):
    """Class shares from {nlcd_code: pixel count} (0 = no data, ignored)."""
    n = sum(c for code, c in counts.items() if code)
    if not n:
        return None
    g = lambda *codes: sum(counts.get(c, 0) for c in codes) / n
    out = {name: 0.0 for name in sorted(set(CLASSES.values()))}
    for code, c in counts.items():
        if code:
            out[CLASSES.get(code, "other")] = out.get(CLASSES.get(code, "other"), 0) + c / n
    out = {k: round(v, 3) for k, v in out.items()}
    out.update(pixels=n,
               decid_share=round(g(41, 90) + 0.5 * g(43), 3),
               evergreen_share=round(g(42) + 0.5 * g(43), 3),
               forest_share=round(g(*FOREST), 3))
    return out


def monthly_curve(composites):
    """[(calendar_date 'YYYY-MM-DD', mean NDVI)] -> 12 monthly medians (None where no composite), by composite mid-date."""
    by_month = {m: [] for m in range(1, 13)}
    for d, v in composites:
        if v is None or int(d[:4]) not in YEARS:
            continue
        mid = datetime.strptime(d, "%Y-%m-%d") + timedelta(days=8)  # a 16-day composite counts for its middle
        by_month[mid.month].append(v)
    return [round(statistics.median(v), 3) if v else None for m, v in sorted(by_month.items())]


def ndvi_summary(curve, window=None):
    """Summer = mean of the Jul-Sep monthly medians. Autumn = NDVI on the walk's own typical peak-colour date
    (midway MCD12Q2 MidGreendown to Dormancy, `window`), or the October median when MCD12Q2 finds no cycle there (basis says which).
    drop = (summer - autumn) / summer."""
    summer = [v for v in curve[6:9] if v is not None]
    a = ndvi_at(curve, window["peak_doy"]) if window else curve[9]
    if len(summer) < 3 or a is None:
        return None
    s = sum(summer) / 3
    basis = f"peak colour {doy_label(window['peak_doy'])}" if window else "October (no MCD12Q2 cycle)"
    return {"monthly": curve, "summer": round(s, 3), "autumn": a, "autumn_basis": basis,
            "drop": round(max(0.0, (s - a) / s), 3) if s > 0 else 0.0}


# ---------- route and geometry (stdlib) ----------

def page_const(walk_id, name):
    html = (WALKS / walk_id / "index.html").read_text(encoding="utf-8")
    m = re.search(rf"const {name} = (\[.*?\]);", html)
    if not m:
        raise SystemExit(f"{walk_id}: no {name} in index.html")
    return json.loads(m.group(1))


def route(walk_id):
    return [(p[0], p[1], p[3]) for p in page_const(walk_id, "PROFILE")]


def view_box(walk_id):
    """The scene the walk shows: its MID box [west, south, east, north]."""
    return page_const(walk_id, "MID")


def inside(box, lon, lat):
    return box[0] <= lon <= box[2] and box[1] <= lat <= box[3]


def sinu_to_lonlat(x, y):
    lat = y / SINU_R
    return math.degrees(x / (SINU_R * math.cos(lat))), math.degrees(lat)


# ---------- downloads (cached) ----------

def get(url, path, check=None, tries=4):
    if path.exists() and path.stat().st_size:
        return path.read_bytes()
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
                body = r.read()
            if check:
                check(r, body)
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(body)
            return body
        except Exception as e:  # noqa: BLE001 - network: retry, then report
            if i == tries - 1:
                raise RuntimeError(f"{url[:120]}...: {e}") from e
            time.sleep(3 * (i + 1))


def as_of(path):
    files = [p for p in ([path] if path.is_file() else path.rglob("*")) if p.is_file()]
    return date.fromtimestamp(max(p.stat().st_mtime for p in files)).isoformat() if files else None


def nlcd(walk_id, box, offline=False):
    """Class counts and elevations of forest/vegetated pixels in the box."""
    import numpy as np
    from PIL import Image
    path = RAW / "nlcd" / f"{walk_id}_mid.tif"
    w, s, e, n = box
    url = (f"{NLCD_WCS}?service=WCS&version=2.0.1&request=GetCoverage&coverageId={NLCD_COVERAGE}"
           f"&subset=Long({w:.5f},{e:.5f})&subset=Lat({s:.5f},{n:.5f})&format=image/geotiff"
           f"&subsettingcrs=http://www.opengis.net/def/crs/EPSG/0/4326")

    def ok(r, body):
        if "tiff" not in r.headers.get("Content-Type", "") or body[:2] not in (b"II", b"MM"):
            raise RuntimeError(f"not a GeoTIFF: {body[:200]!r}")
    if offline and not path.exists():
        raise RuntimeError("offline and no cached NLCD file")
    get(url, path, ok)
    im = Image.open(path)
    t = im.tag_v2.get(34264)  # ModelTransformationTag: [dx, 0, 0, lon0, 0, dy, 0, lat0, ...] (EPSG:4326 output)
    if not t:
        raise RuntimeError("NLCD GeoTIFF has no ModelTransformation tag")
    a = np.asarray(im)
    dem = DemSampler(walk_id)
    counts, forest_elev, veg_elev = {}, [], []
    for r in range(a.shape[0]):
        lat = t[7] + (r + 0.5) * t[5]
        for c in range(a.shape[1]):
            lon = t[3] + (c + 0.5) * t[0]
            if not inside(box, lon, lat):
                continue
            code = int(a[r, c])
            counts[code] = counts.get(code, 0) + 1
            if code in VEGETATED:
                z = dem(lon, lat)
                if z is not None:
                    (forest_elev if code in FOREST else veg_elev).append(z)
    return counts, forest_elev, veg_elev, as_of(path)


class DemSampler:
    """Elevation (m) from the walk's own shipped z12 Terrarium tiles (walks/<id>/dem/12/x/y.webp, lossless)."""

    def __init__(self, walk_id, z=12):
        self.dir, self.z, self.cache = WALKS / walk_id / "dem" / str(z), z, {}

    def __call__(self, lon, lat):
        import numpy as np
        from PIL import Image
        n = 2 ** self.z
        fx = (lon + 180) / 360 * n
        fy = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
        key = (int(fx), int(fy))
        if key not in self.cache:
            p = self.dir / str(key[0]) / f"{key[1]}.webp"
            self.cache[key] = np.asarray(Image.open(p).convert("RGB"), dtype=np.float64) if p.exists() else None
        a = self.cache[key]
        if a is None:
            return None
        px = a[min(a.shape[0] - 1, int((fy - key[1]) * a.shape[0])), min(a.shape[1] - 1, int((fx - key[0]) * a.shape[1]))]
        return float(px[0] * 256 + px[1] + px[2] / 256 - 32768)


def chunks(dates, n=10):
    """API calls for these composites: a call returns everything from start to end, so never span the 2020 gap,
    and at most n (the API's limit) per call."""
    runs = [[]]
    for d in dates:
        if runs[-1] and int(d["calendar_date"][:4]) - int(runs[-1][-1]["calendar_date"][:4]) > 1:
            runs.append([])
        runs[-1].append(d)
    return [r[i:i + n] for r in runs for i in range(0, len(r), n)]


def modis(walk_id, box, offline=False):
    """[(calendar_date, mean NDVI over the box's pixels)] for every composite in YEARS, and the pixel count."""
    w, s, e, n = box
    lon, lat = (w + e) / 2, (s + n) / 2
    km_ns = math.ceil((n - s) * 110.54 / 2 + 0.3)
    km_ew = math.ceil((e - w) * 111.32 * math.cos(math.radians(lat)) / 2 + 0.3)
    folder = RAW / "modis" / f"{walk_id}_mid"
    q = f"latitude={lat:.5f}&longitude={lon:.5f}"
    if offline and not (folder / "dates.json").exists():
        raise RuntimeError("offline and no cached MODIS files")
    dates = json.loads(get(f"{MODIS_API}/dates?{q}", folder / "dates.json"))["dates"]
    dates = [d for d in dates if int(d["calendar_date"][:4]) in YEARS]
    out, keep = [], None
    for chunk in chunks(dates):
        a, b = chunk[0]["modis_date"], chunk[-1]["modis_date"]
        body = json.loads(get(f"{MODIS_API}/subset?{q}&band={MODIS_BAND}&startDate={a}&endDate={b}"
                              f"&kmAboveBelow={km_ns}&kmLeftRight={km_ew}", folder / f"{a}_{b}.json"))
        if keep is None:  # data are row-major from the upper-left pixel
            xll, yll, cs = float(body["xllcorner"]), float(body["yllcorner"]), float(body["cellsize"])
            nr, nc = int(body["nrows"]), int(body["ncols"])
            centres = [(i, *sinu_to_lonlat(xll + (k % nc + 0.5) * cs, yll + (nr - k // nc - 0.5) * cs)) for i, k in enumerate(range(nr * nc))]
            keep = [i for i, lo, la in centres if inside(box, lo, la)]
        for sub in body["subset"]:
            vals = [sub["data"][k] for k in keep if sub["data"][k] != MODIS_FILL]
            out.append((sub["calendar_date"], sum(vals) / len(vals) * 1e-4 if vals else None))
    return out, len(keep or []), as_of(folder)


def phenology(walk_id, box, offline=False):
    """Typical colour window from MCD12Q2 over the box: {band: [day-of-year per year]} for PHENO_BANDS (cycle 1),
    each year = median over the box's pixels that have a cycle, kept when at least half the pixels have one.
    One call per band (the ten annual layers 2015-2024; 2020 dropped after download)."""
    w, s, e, n = box
    lon, lat = (w + e) / 2, (s + n) / 2
    km_ns = math.ceil((n - s) * 110.54 / 2 + 0.3)
    km_ew = math.ceil((e - w) * 111.32 * math.cos(math.radians(lat)) / 2 + 0.3)
    folder = RAW / "mcd12q2" / f"{walk_id}_mid"
    if offline and not folder.exists():
        raise RuntimeError("offline and no cached MCD12Q2 files")
    out, keep = {}, None
    for band in PHENO_BANDS:
        body = json.loads(get(f"{PHENO_API}/subset?latitude={lat:.5f}&longitude={lon:.5f}&band={band}"
                              f"&startDate=A2015001&endDate=A2024001&kmAboveBelow={km_ns}&kmLeftRight={km_ew}",
                              folder / f"{band}.json"))
        if keep is None:
            xll, yll, cs = float(body["xllcorner"]), float(body["yllcorner"]), float(body["cellsize"])
            nr, nc = int(body["nrows"]), int(body["ncols"])
            keep = [k for k in range(nr * nc)
                    if inside(box, *sinu_to_lonlat(xll + (k % nc + 0.5) * cs, yll + (nr - k // nc - 0.5) * cs))]
        out[band.split(".")[0]] = pheno_years(body["subset"], keep)
    return out, len(keep or []), as_of(folder)


def pheno_years(subsets, keep):
    """Per year (YEARS only) the box median day of year of one phenology layer, or None (< half the pixels have a cycle).
    Day of year counts from 1 January of the layer's year, so a date in the next January is > 365."""
    days = []
    for sub in subsets:
        y = int(sub["calendar_date"][:4])
        if y not in YEARS:
            continue
        jan1 = (date(y, 1, 1) - date(1970, 1, 1)).days
        vals = [sub["data"][k] - jan1 + 1 for k in keep if sub["data"][k] != PHENO_FILL]
        days.append(round(statistics.median(vals)) if keep and len(vals) * 2 >= len(keep) else None)
    return days


def colour_window(pheno):
    """The typical peak-colour window: MidGreendown (half the green gone) to Dormancy (mostly leaf-off), medians over
    the years that have both; peak = the median of each year's midpoint. None when fewer than 5 of the 9 years have
    both (desert, evergreen or no seasonal cycle)."""
    pairs = [(a, b) for a, b in zip(pheno.get("MidGreendown", []), pheno.get("Dormancy", [])) if a and b]
    if len(pairs) < 5:
        return None
    return {"start_doy": round(statistics.median(a for a, _ in pairs)), "end_doy": round(statistics.median(b for _, b in pairs)),
            "peak_doy": round(statistics.median((a + b) / 2 for a, b in pairs)), "years": len(pairs)}


def ndvi_at(curve, doy):
    """NDVI on a day of year, linear between the monthly medians (each at its month's 15th); None if a side is missing."""
    mids = [(date(2021, m, 15) - date(2021, 1, 1)).days + 1 for m in range(1, 13)]
    xs = [mids[-1] - 365] + mids + [mids[0] + 365]
    ys = [curve[-1]] + list(curve) + [curve[0]]
    d = (doy - 1) % 365 + 1
    for i in range(len(xs) - 1):
        if xs[i] <= d <= xs[i + 1]:
            if ys[i] is None or ys[i + 1] is None:
                return None
            return round(ys[i] + (ys[i + 1] - ys[i]) * (d - xs[i]) / (xs[i + 1] - xs[i]), 3)
    return None


def doy_label(doy):
    return (date(2021, 1, 1) + timedelta(days=doy - 1)).strftime("%b %-d")


def percentile(xs, p):
    xs = sorted(xs)
    return xs[min(len(xs) - 1, max(0, round(p / 100 * (len(xs) - 1))))]


def walk_entry(walk_id, hike_id, offline=False):
    pts, box = route(walk_id), view_box(walk_id)
    entry = {"hike_id": hike_id, "area": "MID box", "box": box, "lon": round(sum(p[0] for p in pts) / len(pts), 4), "missing": []}
    lc, band = None, None
    try:
        counts, f_el, v_el, nlcd_date = nlcd(walk_id, box, offline)
        lc = shares(counts)
        elev, basis = (f_el, "forest pixels") if len(f_el) >= 20 else (f_el + v_el, "vegetated pixels")
        if len(elev) >= 20:
            band = [round(percentile(elev, 5) / 10) * 10, round(percentile(elev, 95) / 10) * 10]
        entry.update(land_cover=lc, band_m=band, band_basis=basis if band else None,
                     source_nlcd={**SOURCES["nlcd"], "as_of": nlcd_date})
    except Exception as e:  # noqa: BLE001 - record and carry on, never invent numbers
        entry["missing"].append(f"nlcd: {e}")
    window = None
    try:
        pheno, ppx, pheno_date = phenology(walk_id, box, offline)
        window = colour_window(pheno)
        if window:
            window.update(start=doy_label(window["start_doy"]), peak=doy_label(window["peak_doy"]), end=doy_label(window["end_doy"]))
        else:
            entry["missing"].append("mcd12q2: no seasonal cycle in at least half the pixels in 5 of 9 years: autumn = October")
        entry.update(colour_window=window, phenology={**pheno, "pixels": ppx},
                     source_pheno={**SOURCES["pheno"], "as_of": pheno_date, "years": f"{YEARS[0]}-{YEARS[-1]}, 2020 excluded"})
    except Exception as e:  # noqa: BLE001
        entry["missing"].append(f"mcd12q2: {e}: autumn = October")
    nd = None
    try:
        comps, npx, modis_date = modis(walk_id, box, offline)
        nd = ndvi_summary(monthly_curve(comps), window)
        if nd:
            nd.update(pixels=npx, composites=sum(1 for _, v in comps if v is not None))
        else:
            entry["missing"].append("modis: too few summer or autumn composites")
        entry.update(ndvi=nd, source_modis={**SOURCES["modis"], "as_of": modis_date, "years": f"{YEARS[0]}-{YEARS[-1]}, 2020 excluded"})
    except Exception as e:  # noqa: BLE001
        entry["missing"].append(f"modis: {e}")
    if lc is None:
        entry["paint"] = None  # without land cover there is no basis for a tint: walks keep their current look
    else:
        entry["paint"] = season_paint(lc, nd, band, entry["lon"])
    return entry


def main(argv):
    offline = "--offline" in argv
    only = [a for a in argv if not a.startswith("--")]
    manifest = json.loads((WALKS / "manifest.json").read_text())["walks"]
    old = json.loads(OUT.read_text())["walks"] if OUT.exists() else {}
    ids = only or list(manifest)
    with ThreadPoolExecutor(6) as pool:
        results = dict(zip(ids, pool.map(lambda w: walk_entry(w, manifest[w]["hike_id"], offline), ids)))
    walks = {w: results.get(w, old.get(w)) for w in manifest if w in results or w in old}
    doc = {
        "note": "Season colours for the 3D walks, from what grows along each trail (NLCD 2021) and how much it greens "
                "and browns (MODIS NDVI, typical of the years given). Illustrative, not a forecast. Written by pipeline/walks/foliage.py; "
                "the paint rule is season_paint() there. Autumn = each walk's own typical peak-colour date (midway MODIS MCD12Q2 MidGreendown to Dormancy), "
                "October only where MCD12Q2 finds no seasonal cycle (colour_window null).",
        "years": f"{YEARS[0]}-{YEARS[-1]}, 2020 excluded",
        "area": "each walk's MID box (the scene the page shows around the route)",
        "sources": list(SOURCES.values()),
        "walks": walks,
    }
    OUT.write_text(json.dumps(doc, indent=1) + "\n")
    for w in ids:
        e = walks[w]
        nd, lc, p = e.get("ndvi"), e.get("land_cover"), e.get("paint")
        print(f"{w:28} forest {lc['forest_share'] if lc else '-':>5} decid {lc['decid_share'] if lc else '-':>5} "
              f"ndvi S {nd['summer'] if nd else '-'} A {nd['autumn'] if nd else '-'} ({nd['autumn_basis'] if nd else '-'}) drop {nd['drop'] if nd else '-'}  "
              f"alpha S {p['summer']['alpha'] if p else '-'} A {p['autumn']['alpha'] if p else '-'}  {'; '.join(e['missing'])}")
    print("wrote", OUT.relative_to(ROOT))


if __name__ == "__main__":
    main(sys.argv[1:])
