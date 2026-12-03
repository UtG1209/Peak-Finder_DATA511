#!/usr/bin/env python3
"""Build cost.json unit inputs from DOT Table 6, GSA FY2026, EIA, rental-car and EPA figures, and park fees.

Usage: python3 pipeline/cost.py
Every source is keyless (EIA and GSA spreadsheets are downloaded and cached); EIA_API_KEY is used only when set and no spreadsheet is cached.
Inputs/cache: data/raw/lane2 and pipeline/cost_inputs.json; output: app/public/data/cost.json and
data/processed/lane2/cost_sources.json plus price_sources.json (merged into meta.json by pipeline/meta.py)."""
from __future__ import annotations

import argparse
import os
import time
from datetime import date
from pathlib import Path
from typing import Any

import requests

from lane2_common import DATA, RAW, ROOT, ensure_finite, hikes, read_json, write_json
from travel import CITY_AIRPORT, AIRPORT_CITY, dot_rows, fare_lookup, normalize

# EIA API v2 weekly retail gasoline (regular, all formulations); the old seriesid route returns 404
EIA_SERIES = "https://api.eia.gov/v2/petroleum/pri/gnd/data/"
# The same weekly series as a keyless spreadsheet, one file per region code (R10..R50 PADDs, SCA, SWA ... states)
EIA_FILE_URL = "https://www.eia.gov/dnav/pet/xls/PET_PRI_GND_DCUS_{code}_W.xls"
EIA_DIR = RAW / "eia"
GSA_MASTER_URL = "https://www.gsa.gov/system/files/FY2026_PerDiemMasterRatesFile.xlsx"
GSA_MASTER = RAW / "gsa-fy2026-master.xlsx"
COST_INPUTS = Path(__file__).with_name("cost_inputs.json")
GAS_WEEKS = 52
CITY_STATE = {"SEA": "WA", "SFO": "CA", "LAX": "CA", "PHX": "AZ", "DEN": "CO", "DFW": "TX",
              "ORD": "IL", "ATL": "GA", "NYC": "NY", "DCA": "DC"}
# States with their own EIA weekly series; every other state uses its PADD region
EIA_STATE_SERIES = {"CA": "SCA", "CO": "SCO", "FL": "SFL", "MA": "SMA", "MN": "SMN",
                    "NY": "SNY", "OH": "SOH", "TX": "STX", "WA": "SWA"}
PADD_STATES = {
    "R10": "CT ME MA NH RI VT DE DC MD NJ NY PA FL GA NC SC VA WV",
    "R20": "IL IN IA KS KY MI MN MO NE ND OH OK SD TN WI",
    "R30": "AL AR LA MS NM TX",
    "R40": "CO ID MT UT WY",
    "R50": "AK AZ CA HI NV OR WA",
}
STATE_PADD = {state: padd for padd, states in PADD_STATES.items() for state in states.split()}
MONTHS_BY_QUARTER = {1: (1, 2, 3), 2: (4, 5, 6), 3: (7, 8, 9), 4: (10, 11, 12)}
MONTH_NUMBER = {name: i for i, name in enumerate(
    ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"], 1)}
STANDARD_PLACE = "Standard CONUS rate"


def load_cost_inputs() -> dict[str, Any]:
    return read_json(COST_INPUTS)


def rental_car_per_day(inputs: dict[str, Any], quarter: int) -> float:
    """Mean of the two companies' Americas revenue per rental day for that calendar quarter."""
    values = [company["quarters"][str(quarter)]["value"] for company in inputs["rental_car"].values()]
    return round(sum(values) / len(values) + 1e-9, 2)  # half a cent rounds up


def eia_code(state: str) -> str:
    return EIA_STATE_SERIES.get(state) or STATE_PADD[state]


def mean_of_latest(entries: list[tuple[str, float]], weeks: int) -> tuple[float, str, str]:
    """entries are (period, price) newest first. Returns the mean, the oldest and the newest period used."""
    used = entries[:weeks]
    if not used:
        raise ValueError("No weekly gasoline prices to average")
    return sum(price for _, price in used) / len(used), used[-1][0], used[0][0]


def gas_for_trip(home_price: float, park_price: float) -> float:
    """Simple mean of the two ends: the route's states are not known, so no distance share is possible."""
    return round((home_price + park_price) / 2, 2)


def _request_eia(params: dict[str, Any]) -> requests.Response:
    """Retry transient EIA throttling/server failures without retrying client errors."""
    for attempt in range(3):
        try:
            response = requests.get(EIA_SERIES, params=params, timeout=90)
        except requests.RequestException:
            if attempt == 2:
                raise
        else:
            if response.status_code != 429 and response.status_code < 500:
                return response
            if attempt == 2:
                return response
        time.sleep(2 ** attempt)
    raise RuntimeError("EIA request exhausted retries")


def _gas_from_api(code: str, key: str) -> list[tuple[str, float]]:
    cache = RAW / f"eia-{code}-gas.json"
    if cache.exists():
        data = read_json(cache)
    else:
        r = _request_eia({"api_key": key, "frequency": "weekly", "facets[duoarea][]": code,
                          "facets[product][]": "EPMR", "data[]": "value", "length": GAS_WEEKS, "sort[0][column]": "period",
                          "sort[0][direction]": "desc"})
        if r.status_code >= 400:
            raise RuntimeError(f"EIA request failed ({r.status_code}): {r.text[:300]}")
        data = r.json()
        if not data.get("response", {}).get("data"):
            raise RuntimeError(f"EIA returned no weekly gasoline values for {code}: {data}")
        RAW.mkdir(parents=True, exist_ok=True)
        write_json(cache, data)
    rows = data["response"]["data"]
    return [(str(row["period"]), float(row["value"])) for row in rows if row.get("value") not in (None, "", "-")]


def read_eia_sheet(path: Path, code: str) -> list[tuple[str, float]]:
    import xlrd

    book = xlrd.open_workbook(str(path))
    sheet = book.sheet_by_name("Data 1")
    wanted = f"EMM_EPMR_PTE_{code}_DPG"  # regular grade, all formulations
    column = next((c for c in range(sheet.ncols) if sheet.cell_value(1, c) == wanted), None)
    if column is None:
        raise ValueError(f"{path.name} has no {wanted} column")
    entries = []
    for r in range(sheet.nrows - 1, 2, -1):
        value = sheet.cell_value(r, column)
        if isinstance(value, float):
            when = xlrd.xldate_as_datetime(sheet.cell_value(r, 0), book.datemode)
            entries.append((when.date().isoformat(), value))
    return entries


def _gas_from_download(code: str) -> list[tuple[str, float]]:
    path = EIA_DIR / f"PET_PRI_GND_DCUS_{code}_W.xls"
    if not path.exists():
        r = requests.get(EIA_FILE_URL.format(code=code), timeout=90)
        r.raise_for_status()
        EIA_DIR.mkdir(parents=True, exist_ok=True)
        path.write_bytes(r.content)
    return read_eia_sheet(path, code)


def fetch_gas(code: str) -> list[tuple[str, float]]:
    """Weekly regular gasoline, newest first. Keyless spreadsheet unless a cached download is absent and EIA_API_KEY is set."""
    key = os.environ.get("EIA_API_KEY", "").strip()
    if key and not (EIA_DIR / f"PET_PRI_GND_DCUS_{code}_W.xls").exists():
        return _gas_from_api(code, key)
    return _gas_from_download(code)


def _season_months(begin: Any, end: Any) -> frozenset[int]:
    if not begin or not end:
        return frozenset(range(1, 13))
    first = MONTH_NUMBER[str(begin).split()[0].lower()]
    last = MONTH_NUMBER[str(end).split()[0].lower()]
    if first <= last:
        return frozenset(range(first, last + 1))
    return frozenset(list(range(first, 13)) + list(range(1, last + 1)))


def parse_gsa_rows(rows: list[Any]) -> dict[str, Any]:
    """Rows of the GSA FY2026 master rates sheet: ID, STATE, DESTINATION, COUNTY, SEASON BEGIN, SEASON END, lodging, M&IE."""
    standard = None
    places = []
    for row in rows:
        if len(row) < 8:
            continue
        destination = str(row[2] or "")
        if destination.startswith("Standard CONUS"):
            standard = {"lodging": float(row[6]), "mie": float(row[7])}
        elif row[1] and isinstance(row[6], (int, float)):
            counties = [part.split(" less ")[0].strip().lower() for part in str(row[3]).split("/")]
            places.append({"state": str(row[1]), "destination": destination, "counties": counties,
                           "months": _season_months(row[4], row[5]), "lodging": float(row[6]), "mie": float(row[7])})
    if standard is None:
        raise ValueError("GSA master rates file has no Standard CONUS rate row")
    return {"standard": standard, "places": places}


def load_gsa_master() -> dict[str, Any]:
    if not GSA_MASTER.exists():
        r = requests.get(GSA_MASTER_URL, timeout=90)
        r.raise_for_status()
        RAW.mkdir(parents=True, exist_ok=True)
        GSA_MASTER.write_bytes(r.content)
    import openpyxl

    sheet = openpyxl.load_workbook(GSA_MASTER, read_only=True)["Master"]
    return parse_gsa_rows(list(sheet.iter_rows(values_only=True)))


def gsa_rates_for_hike(hike: dict[str, Any], table: dict[str, Any], quarter: int) -> tuple[float, float, str]:
    """Mean nightly lodging and M&IE over the quarter's months for the hike's county, else the federal standard rate."""
    county = str(hike["aqi_county"]["name"]).split(",", 1)[0].lower().replace(" county", "").replace(" parish", "").strip()
    matches = [p for p in table["places"] if p["state"] == hike["state"] and county in p["counties"]]
    if not matches:
        standard = table["standard"]
        return standard["lodging"], standard["mie"], STANDARD_PLACE
    place = matches[0]["destination"]
    rows = [p for p in matches if p["destination"] == place]
    lodging, mie = [], []
    for month in MONTHS_BY_QUARTER[quarter]:
        row = next((p for p in rows if month in p["months"]), None)
        if row is None:
            raise ValueError(f"GSA has no rate for {place} in month {month} ({hike['id']})")
        lodging.append(row["lodging"])
        mie.append(row["mie"])
    return sum(lodging) / len(lodging), sum(mie) / len(mie), place


def permit_fee_for_quarter(config: Any, quarter: int) -> float:
    """Return the fixed hike permit fee plus any source-backed seasonal booking fee."""
    if isinstance(config, dict):
        by_quarter = config.get("quarterly_permit_fee", {})
        return float(config.get("permit_fee", 0)) + float(by_quarter.get(str(quarter), by_quarter.get(quarter, 0)))
    return float(config or 0)


def lookup_fare_or_drive(dot: list[dict[str, Any]], origin: str, destination: str, quarter: int,
                         hike_id: str, city: str, missing_fares: list[str]) -> tuple[float, int]:
    try:
        return fare_lookup(dot, origin, destination, quarter)
    except ValueError as exc:
        missing_fares.append(f"{hike_id}/{city}/Q{quarter}: {exc}")
        return 0.0, 0


def cached_date(path: Path) -> str:
    return date.fromtimestamp(path.stat().st_mtime).isoformat()


def build_cost(hike_rows: list[dict[str, Any]], travel_rows: list[dict[str, Any]], dot: list[dict[str, Any]],
               gsa: dict[str, Any], gas: dict[str, float], fees: dict[str, Any], inputs: dict[str, Any],
               missing_fares: list[str] | None = None) -> tuple[list[dict[str, Any]], set[int]]:
    """One cost row per hike, city and quarter. Returns the rows and the DOT years the fares came from."""
    travel = {(r["hike_id"], r["city"]): r for r in travel_rows}
    mpg = float(inputs["fuel_economy"]["mpg"])
    missing_fares = missing_fares if missing_fares is not None else []
    costs = []
    fare_years: set[int] = set()
    fares: dict[tuple[str, str, int], tuple[float, int]] = {}  # the scan is slow; hikes share airport pairs
    for hike in hike_rows:
        hid = hike["id"]
        fee = fees.get("parks", {}).get(hike.get("park_code"), {})
        if "entry_fee_vehicle" not in fee:
            raise ValueError(f"No verified entry_fee_vehicle for {hike.get('park_code')} in nps_fees.json")
        permit = fees.get("permits", {}).get(hid, 0)
        park_gas = gas[eia_code(hike["state"])]
        for city in CITY_AIRPORT:
            t = travel.get((hid, city))
            if not t:
                raise ValueError(f"Missing travel row for {hid}/{city}; run travel.py first")
            origin, destination = CITY_AIRPORT[city], t["airport"]
            gas_value = gas_for_trip(gas[eia_code(CITY_STATE[city])], park_gas)
            for quarter in range(1, 5):
                pair = (origin, destination, quarter)
                if pair not in fares:
                    fares[pair] = lookup_fare_or_drive(dot, origin, destination, quarter, hid, city, missing_fares)
                fare, year = fares[pair]
                if year:
                    fare_years.add(year)
                lodging, meals, _ = gsa_rates_for_hike(hike, gsa, quarter)
                costs.append({"hike_id": hid, "city": city, "quarter": quarter,
                              "fare_one_way": fare, "car_per_day": rental_car_per_day(inputs, quarter), "drive_mi": float(t["drive_mi"]),
                              "gas_per_gal": gas_value, "mpg": mpg, "lodging_per_night": round(lodging),
                              "meals_per_day": meals, "entry_fee_vehicle": float(fee["entry_fee_vehicle"]),
                              "permit_fee": permit_fee_for_quarter(permit, quarter)})
    ensure_finite(costs, ("fare_one_way", "car_per_day", "drive_mi", "gas_per_gal", "mpg", "lodging_per_night", "meals_per_day", "entry_fee_vehicle", "permit_fee"))
    return costs, fare_years


def describe_sources(fare_years: set[int], missing_fares: list[str], gas_span: tuple[str, str], inputs: dict[str, Any],
                     fees: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, str]]]:
    """The cost_sources block for meta.json, and the matching entries for meta.sources."""
    dot_date = cached_date(RAW / "dot-table6.json")
    gsa_date = cached_date(GSA_MASTER)
    companies = list(inputs["rental_car"].values())
    filed = max(q["filed"] for c in companies for q in c["quarters"].values())
    mpg = inputs["fuel_economy"]
    fare_detail = (f"Average one-way fare of the airport pair, latest DOT year for each quarter (years {min(fare_years)} to {max(fare_years)}), as of {dot_date}. "
                   "A value of $0 means DOT has no fare for that airport-pair quarter; those trips default to driving.")
    cost_sources = {
        "fare": {"label": "U.S. DOT Consumer Airfare Report, Table 6", "detail": fare_detail, "url": "https://data.transportation.gov/d/yj5y-b2ir"},
        "lodging": {"label": "GSA per diem rates, FY2026 master file",
                    "detail": (f"Nightly lodging and meals (M&IE) of the hike's county, the mean of the quarter's three months because the rate changes by season, as of {gsa_date}. "
                               f"Where GSA lists no rate for the county, the federal Standard CONUS rate (lodging $110, M&IE $68) applies. These are government per diem rates, not hotel prices."),
                    "url": "https://www.gsa.gov/travel/plan-a-trip/per-diem-rates/per-diem-files"},
        "gas": {"label": "EIA weekly retail gasoline prices, regular grade",
                "detail": (f"Mean of the latest {GAS_WEEKS} weekly prices ({gas_span[0]} to {gas_span[1]}) for the home city's region and the park's region, then the simple mean of the two, as of {gas_span[1]}. "
                           "A region is the state where EIA publishes one, else its PADD."),
                "url": "https://www.eia.gov/petroleum/gasdiesel/"},
        "mpg": {"label": mpg["label"], "detail": f"{mpg['mpg']} mpg: {mpg['detail']}, as of {mpg['checked']}.", "url": mpg["url"]},
        "car": {"label": "Avis Budget Group and Hertz quarterly results, Americas",
                "detail": ("Rental car per day: the mean of the two companies' Americas revenue per rental day for the same calendar quarter "
                           f"(Q1 to Q3 2026 and Q4 2025), as of {filed}. A national company figure, not a city or airport price; sales tax and airport fees are not added."),
                "url": companies[0]["quarters"]["3"]["url"]},
        "fees": {"label": "National Park Service entrance and permit fees",
                 "detail": f"Park entrance fee per vehicle and day-hike permit fees from each park's NPS page, as of {fees['_checked']}; the notes per park are in pipeline/nps_fees.json. {fees['_scope']}",
                 "url": "https://www.nps.gov/planyourvisit/fees.htm"},
    }
    # Old key name kept until the Hike page (Plan 1) reads "car" and "mpg"; its content is sourced, not assumed.
    cost_sources["assumed"] = {"label": "Avis Budget Group and Hertz results (rental car), EPA Automotive Trends Report (fuel economy)",
                               "detail": f"Rental car per day and fuel economy {mpg['mpg']} mpg, both from published sources as of {filed}",
                               "url": cost_sources["car"]["url"]}
    sources = [
        {"name": "DOT Consumer Airfare Report, Table 6", "url": "https://www.transportation.gov/policy/aviation-policy/domestic-airline-consumer-airfare-report", "as_of": dot_date},
        {"name": "GSA per diem", "url": "https://www.gsa.gov/travel/plan-a-trip/per-diem-rates/per-diem-files", "as_of": gsa_date},
        {"name": "EIA gasoline prices", "url": "https://www.eia.gov/petroleum/gasdiesel/", "as_of": gas_span[1]},
        {"name": "EPA Automotive Trends Report (fuel economy)", "url": mpg["url"], "as_of": mpg["checked"]},
        {"name": "Avis Budget Group quarterly results (rental car revenue per day)", "url": companies[0]["quarters"]["3"]["url"], "as_of": max(q["filed"] for q in companies[0]["quarters"].values())},
        {"name": "Hertz quarterly results (rental car revenue per day)", "url": companies[1]["quarters"]["3"]["url"], "as_of": max(q["filed"] for q in companies[1]["quarters"].values())},
    ]
    return cost_sources, sources


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fees", type=Path, default=Path(__file__).with_name("nps_fees.json"))
    args = parser.parse_args()
    hikes_rows = hikes()
    travel_rows = read_json(DATA / "travel.json")
    wanted = {normalize(AIRPORT_CITY[c]) for c in AIRPORT_CITY}  # keep only rows between airports we use: a full scan per lookup is far too slow
    dot = [{key: r[key] for key in ("year", "quarter", "fare", "city1", "city2")} for r in dot_rows()
           if any(w in normalize(r.get("city1", "")) for w in wanted) and any(w in normalize(r.get("city2", "")) for w in wanted)]
    gsa = load_gsa_master()
    codes = sorted({eia_code(CITY_STATE[c]) for c in CITY_AIRPORT} | {eia_code(h["state"]) for h in hikes_rows})
    averages = {code: mean_of_latest(fetch_gas(code), GAS_WEEKS) for code in codes}
    gas = {code: average[0] for code, average in averages.items()}
    gas_span = (min(a[1] for a in averages.values()), max(a[2] for a in averages.values()))
    fees = read_json(args.fees)
    inputs = load_cost_inputs()
    missing: list[str] = []
    costs, fare_years = build_cost(hikes_rows, travel_rows, dot, gsa, gas, fees, inputs, missing)
    cost_sources, sources = describe_sources(fare_years, missing, gas_span, inputs, fees)
    print(f"{len(missing)} fare rows have no DOT market value; those rows are drive-only:", *sorted(set(missing)), sep="\n  ")
    write_json(DATA / "cost.json", costs)
    processed = ROOT / "data" / "processed" / "lane2"
    write_json(processed / "cost_sources.json", cost_sources)
    write_json(processed / "price_sources.json", sources)
    print(f"Wrote {len(costs)} cost rows; run pipeline/meta.py --publish to merge the sources into meta.json")


if __name__ == "__main__":
    main()
