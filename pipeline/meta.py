"""meta.json: sources with links and as-of dates (lane 1).

The as-of date of a downloaded source is the date of its newest file in data/raw/; a source looked up by hand
carries the date of the last check. cost_sources come from data/processed/lane2/cost_sources.json (written by cost.py).

Run from the repo root:  .venv/Scripts/python.exe pipeline/meta.py [--publish]
Output: data/processed/meta.json; --publish also copies it into app/public/data/.
"""

import json
import shutil
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
APP_META = ROOT / "app" / "public" / "data" / "meta.json"
OUT_FILE = ROOT / "data" / "processed" / "meta.json"
HIKES_FILE = ROOT / "data" / "processed" / "hikes.json"

PIPELINE_VERSION = "1.0.0"

LANE_1_SOURCES = [
    ("NPS Visitor Use Statistics (IRMA)", "https://irma.nps.gov/STATS/", "nps"),
    ("NOAA GHCN-Daily", "https://www.ncei.noaa.gov/access/search/data-search/daily-summaries", "ghcn"),
    ("EPA AirData daily AQI by county", "https://aqs.epa.gov/aqsweb/airdata/download_files.html", "epa"),
    ("NPS park pages (trail length, gain, difficulty, permits)", "https://www.nps.gov/", "nps_pages"),
    ("Wikimedia Commons (hike photos, open licences)", "https://commons.wikimedia.org/", "catalogue"),
    ("FCC Area API (trailhead county)", "https://geo.fcc.gov/api/census/", "fcc"),
]

# Point lookups recorded by hand in pipeline/catalogue/geo_facts.csv: no raw cache, so the date is the last lookup.
LOOKUP_SOURCES = [
    ("OpenStreetMap via Nominatim (trailheads and end points), © OpenStreetMap contributors, ODbL",
     "https://www.openstreetmap.org/copyright", "2026-11-25"),
    ("NPS Data API, places (trailheads and end points)", "https://www.nps.gov/subjects/developer/api-documentation.htm", "2026-11-25"),
    ("USGS 3DEP Elevation Point Query Service (summit elevations, net gains)", "https://epqs.nationalmap.gov/v1/docs", "2026-11-25"),
    ("USGS GNIS (summit points)", "https://www.usgs.gov/tools/geographic-names-information-system-gnis", "2026-11-24"),
    ("EPA Automotive Trends Report 2025 (fuel economy)", "https://www.epa.gov/automotive-trends", "2026-12-02"),
    ("Avis Budget Group and Hertz quarterly results (rental car revenue per day)", "https://www.sec.gov/edgar/search/", "2026-12-02"),
    ("NPS park fee pages (entrance, permits, parking tags)", "https://www.nps.gov/planyourvisit/fees.htm", "2026-12-02"),
    ("OSRM on OpenStreetMap data (park-road miles OpenRouteService cannot route)", "https://project-osrm.org/", "2026-12-02"),
    ("EPA AirData monitor and site lists (neighbouring county with a daily PM2.5 monitor, three hikes)",
     "https://aqs.epa.gov/aqsweb/airdata/download_files.html#Meta", "2026-12-09"),
]

# Cost and travel downloads, by their path under data/raw/. OpenRouteService has no raw file on every machine,
# so it keeps the date already published.
LANE_2_SOURCES = [
    ("DOT Consumer Airfare Report, Table 6", "https://www.transportation.gov/policy/aviation-policy/domestic-airline-consumer-airfare-report", "lane2/dot-table6.json"),
    ("GSA per diem", "https://www.gsa.gov/travel/plan-a-trip/per-diem-rates", "lane2/gsa"),
    ("EIA gasoline prices", "https://www.eia.gov/petroleum/gasdiesel/", "lane2/eia"),
    ("OpenRouteService", "https://openrouteservice.org/", None),
]


FOLIAGE_FILE = ROOT / "pipeline" / "walks" / "foliage.json"


def foliage_sources():
    """3D walk season colours (pipeline/walks/foliage.py): the newest download date per source, read from the committed
    foliage.json so no raw cache is needed."""
    if not FOLIAGE_FILE.exists():
        return []
    doc = json.loads(FOLIAGE_FILE.read_text(encoding="utf-8"))
    out = []
    for key, source in (("source_nlcd", doc["sources"][0]), ("source_modis", doc["sources"][1])):
        dates = [w[key]["as_of"] for w in doc["walks"].values() if w.get(key, {}).get("as_of")]
        if dates:
            out.append((source["name"] + " (3D walk season colours)", source["url"], max(dates)))
    return out


def as_of(folder, fallback=None):
    path = RAW / folder if folder else None
    files = []
    if path and path.is_file():
        files = [path]
    elif path:
        files = [p for p in path.glob("*") if p.is_file()]
    if not files and fallback:  # raw cache not on this machine: keep the date already published
        return fallback
    newest = date.fromtimestamp(max(path.stat().st_mtime for path in files)).isoformat()
    # Another machine may have published from newer downloads; never move the date back.
    return max(newest, fallback) if fallback else newest


def cost_sources(previous):
    """Lane 2's cost_sources.json (written by cost.py) when it exists, else what the app already has."""
    path = ROOT / "data" / "processed" / "lane2" / "cost_sources.json"
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else previous["cost_sources"]


def build(previous, hike_count):
    downloaded = LANE_1_SOURCES + LANE_2_SOURCES
    lookups = LOOKUP_SOURCES + foliage_sources()
    own = {name for name, _, _ in downloaded + lookups}
    old_dates = {s["name"]: s["as_of"] for s in previous["sources"]}
    sources = [{"name": name, "url": url, "as_of": as_of(folder, old_dates.get(name))} for name, url, folder in downloaded]
    sources += [{"name": name, "url": url, "as_of": looked_up} for name, url, looked_up in lookups]
    sources += [source for source in previous["sources"] if source["name"] not in own]
    return {
        "fake": False,
        "pipeline_version": PIPELINE_VERSION,
        "generated": date.today().isoformat(),
        "typical_years": previous["typical_years"],
        "hike_count": hike_count,
        "cost_sources": cost_sources(previous),
        "sources": sources,
    }


def main():
    previous = json.loads(APP_META.read_text(encoding="utf-8"))
    hike_count = len(json.loads(HIKES_FILE.read_text(encoding="utf-8")))
    meta = build(previous, hike_count)
    OUT_FILE.write_text(json.dumps(meta, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {OUT_FILE.relative_to(ROOT)}: {len(meta['sources'])} sources")
    if "--publish" in sys.argv:
        shutil.copyfile(OUT_FILE, APP_META)
        print("Copied to app/public/data/meta.json")


if __name__ == "__main__":
    main()
