"""GSA per diem rates, FY2027 master file (keyless spreadsheet download).

FY2027 runs October 1, 2026 to September 30, 2027, so Q4 uses Oct-Dec 2026 and Q1-Q3 use 2027.
A quarter's lodging is the mean nightly rate over every day of that quarter (seasons change mid-quarter).
Counties GSA does not list get the standard CONUS row.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

import openpyxl
import requests

from lane2_common import RAW

FILE_URL = "https://www.gsa.gov/system/files/FY2027_PerDiemRates_Validated090126.xlsx"
PAGE_URL = "https://www.gsa.gov/travel/plan-a-trip/per-diem-rates/per-diem-files"
FISCAL_YEAR = "FY2027"

QUARTER_SPAN = {
    1: (date(2027, 1, 1), date(2027, 3, 31)),
    2: (date(2027, 4, 1), date(2027, 6, 30)),
    3: (date(2027, 7, 1), date(2027, 9, 30)),
    4: (date(2026, 10, 1), date(2026, 12, 31)),
}


def download() -> Path:
    path = RAW / "gsa" / Path(FILE_URL).name
    if path.exists():
        return path
    response = requests.get(FILE_URL, timeout=90, headers={"User-Agent": "Mozilla/5.0"})
    response.raise_for_status()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(response.content)
    return path


def parse_day(text: str) -> date:
    return datetime.strptime(text.strip(), "%B %d, %Y").date()


def read_rows(path: Path) -> list[dict[str, Any]]:
    """One dict per season row: state, destination, counties, begin, end, lodging, mie."""
    sheet = openpyxl.load_workbook(path, read_only=True).worksheets[0]
    rows = []
    for values in list(sheet.iter_rows(values_only=True))[2:]:
        state, destination, counties, begin, end, lodging, mie = values[:7]
        if lodging is None or begin is None:
            continue
        rows.append({"state": state, "destination": destination, "counties": counties or "",
                     "begin": parse_day(begin), "end": parse_day(end),
                     "lodging": float(lodging), "mie": float(mie)})
    return rows


def county_names(field: str) -> list[str]:
    """'Coconino / Yavapai less the city of Sedona' -> ['coconino', 'yavapai']."""
    names = []
    for part in field.replace(",", "/").split("/"):
        name = part.split(" less ")[0].strip().lower()
        if name:
            names.append(name)
    return names


def hike_county(hike: dict[str, Any]) -> str:
    name = hike["aqi_county"]["name"].split(",")[0]
    return name.replace(" County", "").strip().lower()


def locality_rows(hike: dict[str, Any], rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    county = hike_county(hike)
    found = [r for r in rows if r["state"] == hike["state"] and county in county_names(r["counties"])]
    if found:
        return found
    standard = [r for r in rows if r["state"] is None]
    if len(standard) != 1:
        raise ValueError("GSA file must have exactly one standard CONUS row")
    return standard


def quarter_rates(hike: dict[str, Any], rows: list[dict[str, Any]], quarter: int) -> tuple[float, float, str]:
    """(mean nightly lodging over the quarter, M&IE per day, GSA destination name)."""
    seasons = locality_rows(hike, rows)
    first, last = QUARTER_SPAN[quarter]
    nightly = []
    day = first
    while day <= last:
        match = [s for s in seasons if s["begin"] <= day <= s["end"]]
        if len(match) != 1:
            raise ValueError(f"GSA has {len(match)} seasons for {hike['id']} on {day}")
        nightly.append(match[0]["lodging"])
        day += timedelta(days=1)
    mie = {s["mie"] for s in seasons}
    if len(mie) != 1:
        raise ValueError(f"GSA M&IE changes within the year for {hike['id']}")
    destination = seasons[0]["destination"] or "Standard CONUS rate"
    return sum(nightly) / len(nightly), mie.pop(), destination
