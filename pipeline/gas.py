"""EIA weekly retail gasoline prices (regular, all formulations), keyless spreadsheet downloads.

A trip's gas price is the simple mean of two EIA areas: the home city's and the park state's.
Each area is the state series where EIA publishes one, else the state's PADD region.
"""
from __future__ import annotations

from datetime import date, timedelta
from pathlib import Path

import requests
import xlrd

from lane2_common import RAW

SERIES_URL = "https://www.eia.gov/dnav/pet/hist_xls/EMM_EPMR_PTE_{area}_DPGw.xls"
PAGE_URL = "https://www.eia.gov/petroleum/gasdiesel/"
WEEKS = 52

# States with their own EIA weekly retail series.
STATE_SERIES = {"CA": "SCA", "CO": "SCO", "FL": "SFL", "MA": "SMA", "MN": "SMN",
                "NY": "SNY", "OH": "SOH", "TX": "STX", "WA": "SWA"}

PADD = {
    "R1X": ("CT", "ME", "MA", "NH", "RI", "VT"),
    "R1Y": ("DE", "DC", "MD", "NJ", "NY", "PA"),
    "R1Z": ("FL", "GA", "NC", "SC", "VA", "WV"),
    "R20": ("IL", "IN", "IA", "KS", "KY", "MI", "MN", "MO", "NE", "ND", "OH", "OK", "SD", "TN", "WI"),
    "R30": ("AL", "AR", "LA", "MS", "NM", "TX"),
    "R40": ("CO", "ID", "MT", "UT", "WY"),
    "R50": ("AK", "AZ", "CA", "HI", "NV", "OR", "WA"),
}

AREA_NAMES = {
    "SCA": "California", "SCO": "Colorado", "SFL": "Florida", "SMA": "Massachusetts", "SMN": "Minnesota",
    "SNY": "New York", "SOH": "Ohio", "STX": "Texas", "SWA": "Washington",
    "R1X": "New England (PADD 1A)", "R1Y": "Central Atlantic (PADD 1B)", "R1Z": "Lower Atlantic (PADD 1C)",
    "R20": "Midwest (PADD 2)", "R30": "Gulf Coast (PADD 3)", "R40": "Rocky Mountain (PADD 4)",
    "R50": "West Coast (PADD 5)",
}

CITY_STATE = {"SEA": "WA", "SFO": "CA", "LAX": "CA", "PHX": "AZ", "DEN": "CO",
              "DFW": "TX", "ORD": "IL", "ATL": "GA", "NYC": "NY", "DCA": "DC"}


def area_for_state(state: str) -> str:
    if state in STATE_SERIES:
        return STATE_SERIES[state]
    for area, states in PADD.items():
        if state in states:
            return area
    raise ValueError(f"No EIA gasoline area for state {state!r}")


def download(area: str) -> Path:
    path = RAW / "eia" / f"EMM_EPMR_PTE_{area}_DPGw.xls"
    if path.exists():
        return path
    response = requests.get(SERIES_URL.format(area=area), timeout=90, headers={"User-Agent": "Mozilla/5.0"})
    response.raise_for_status()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(response.content)
    return path


def read_weeks(path: Path) -> list[tuple[date, float]]:
    """All (week, $/gal) rows of the series' "Data 1" sheet, oldest first."""
    book = xlrd.open_workbook(str(path))
    sheet = book.sheet_by_name("Data 1")
    rows = []
    for i in range(sheet.nrows):
        week, value = sheet.cell_value(i, 0), sheet.cell_value(i, 1)
        if isinstance(week, float) and isinstance(value, float):
            rows.append((date(1899, 12, 30) + timedelta(days=int(week)), value))
    if not rows:
        raise ValueError(f"No weekly prices in {path}")
    return rows


def latest_mean(rows: list[tuple[date, float]], weeks: int = WEEKS) -> tuple[float, date, date]:
    last = rows[-weeks:]
    mean = sum(value for _, value in last) / len(last)
    return round(mean, 2), last[0][0], last[-1][0]


def prices(areas: set[str]) -> dict[str, tuple[float, date, date]]:
    return {area: latest_mean(read_weeks(download(area))) for area in sorted(areas)}


def trip_gas(city: str, park_state: str, by_area: dict[str, tuple[float, date, date]]) -> float:
    home = by_area[area_for_state(CITY_STATE[city])][0]
    park = by_area[area_for_state(park_state)][0]
    return round((home + park) / 2, 2)
