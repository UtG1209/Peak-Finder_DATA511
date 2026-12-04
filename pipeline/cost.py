#!/usr/bin/env python3
"""Build cost.json unit inputs. Every value comes from a named, dated source; none is assumed.

Fares: DOT Table 6. Lodging and meals: GSA per diem FY2027. Gas: EIA weekly retail prices, home and park ends.
Rental car and fuel economy: pipeline/cost_inputs.json. Fees: pipeline/nps_fees.json. Drive miles: travel.json.

Usage: python3 pipeline/cost.py   (no API key needed)
Output: app/public/data/cost.json and data/processed/lane2/cost_sources.json (merged into meta.json by meta.py).
"""
from __future__ import annotations

import argparse
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path
from typing import Any

import gas
import gsa
from lane2_common import DATA, RAW, ROOT, ensure_finite, hikes, read_json, write_json
from travel import AIRPORT_CITY, CITY_AIRPORT, dot_rows, fare_lookup, normalize

HERE = Path(__file__).parent
FIELDS = ("fare_one_way", "car_per_day", "drive_mi", "gas_per_gal", "mpg", "lodging_per_night",
          "meals_per_day", "entry_fee_vehicle", "permit_fee")


def permit_fee_for_quarter(config: Any, quarter: int) -> float:
    """The fixed hike permit fee plus any source-backed seasonal booking fee."""
    if isinstance(config, dict):
        by_quarter = config.get("quarterly_permit_fee", {})
        return float(config.get("permit_fee", 0)) + float(by_quarter.get(str(quarter), 0))
    return float(config or 0)


def lookup_fare_or_drive(dot: list[dict[str, Any]], origin: str, destination: str, quarter: int,
                         hike_id: str, city: str, missing_fares: list[str]) -> tuple[float, int]:
    try:
        return fare_lookup(dot, origin, destination, quarter)
    except ValueError as exc:
        missing_fares.append(f"{hike_id}/{city}/Q{quarter}: {exc}")
        return 0.0, 0


def car_by_quarter(inputs: dict[str, Any]) -> dict[int, float]:
    """Mean of the two companies' Americas revenue per rental day for each calendar quarter."""
    out = {}
    for quarter, q in inputs["car"]["quarters"].items():
        total = Decimal(str(q["avis"])) + Decimal(str(q["hertz"]))
        out[int(quarter)] = float((total / 2).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
    return out


def money(value: float) -> str:
    return f"${value:.2f}"


def build_sources(inputs: dict[str, Any], car: dict[int, float], fare_years: set[int], any_missing_fare: bool,
                  gas_prices: dict[str, tuple[float, date, date]], dot_as_of: str) -> dict[str, dict[str, str]]:
    fare_detail = f"Average one-way city-pair fare, latest year with that quarter: {min(fare_years)} to {max(fare_years)}. Downloaded {dot_as_of}."
    if any_missing_fare:
        fare_detail += " A value of $0 means DOT has no fare for that airport-pair quarter; those trips default to driving."

    standard = [r for r in gsa.read_rows(gsa.download()) if r["state"] is None][0]
    lodging_detail = (f"{gsa.FISCAL_YEAR} rates (October 1, 2026 to September 30, 2027) for the hike's county: nightly lodging "
                      "averaged over the days of each quarter, and the daily meals and incidentals (M&IE) rate. Counties GSA does not "
                      f"list use its standard CONUS rate, {money(standard['lodging'])} lodging and {money(standard['mie'])} M&IE.")

    first_week = min(start for _, start, _ in gas_prices.values())
    last_week = max(end for _, _, end in gas_prices.values())
    gas_detail = (f"Regular gasoline, mean of the {gas.WEEKS} weeks {first_week.isoformat()} to {last_week.isoformat()}. A trip's price is the "
                  "mean of the home city's area and the park state's area: the state series where EIA publishes one, else the PADD region.")

    car_lines = []
    for quarter in (1, 2, 3, 4):
        q = inputs["car"]["quarters"][str(quarter)]
        car_lines.append(f"Q{quarter} {money(car[quarter])} ({q['period']}: Avis {money(q['avis'])}, Hertz {money(q['hertz'])})")
    car_detail = ("Mean of Avis Budget Group Americas revenue per day and Hertz Americas revenue per transaction day, "
                  "from the quarterly results for the same calendar quarter: " + "; ".join(car_lines) + ". One national "
                  "figure per quarter for every airport; the releases do not break out the taxes and airport fees on a renter's bill.")

    fees_detail = ("Private-vehicle entrance pass (7 days) and day-hike permit or reservation fees from each park's NPS page, "
                   "checked 2026-11-25 and 2026-12-02. The Smokies charge no entrance fee; their entry is the $5 daily parking tag. "
                   "Fees charged only when a permit is awarded (Angels Landing $3 a person, Half Dome $10 a person) are not included; "
                   "the application fees are.")

    return {
        "fare": {"label": "U.S. DOT Consumer Airfare Report, Table 6", "detail": fare_detail,
                 "url": "https://data.transportation.gov/d/yj5y-b2ir"},
        "lodging": {"label": f"GSA per diem, {gsa.FISCAL_YEAR}", "detail": lodging_detail, "url": gsa.PAGE_URL},
        "gas": {"label": "EIA weekly retail gasoline prices", "detail": gas_detail, "url": gas.PAGE_URL},
        "mpg": {"label": inputs["mpg"]["label"], "detail": inputs["mpg"]["detail"], "url": inputs["mpg"]["url"]},
        "car": {"label": inputs["car"]["label"], "detail": car_detail, "url": inputs["car"]["url"]},
        "fees": {"label": "National Park Service entrance and permit fees", "detail": fees_detail,
                 "url": "https://www.nps.gov/planyourvisit/fees.htm"},
    }


def build_cost(hike_rows: list[dict[str, Any]], travel_rows: list[dict[str, Any]], dot: list[dict[str, Any]],
               gsa_rows: list[dict[str, Any]], gas_prices: dict[str, tuple[float, date, date]], fees: dict[str, Any],
               inputs: dict[str, Any], missing_fares: list[str]) -> tuple[list[dict[str, Any]], set[int]]:
    travel = {(r["hike_id"], r["city"]): r for r in travel_rows}
    car = car_by_quarter(inputs)
    mpg = float(inputs["mpg"]["value"])
    costs = []
    fare_years: set[int] = set()
    for hike in hike_rows:
        hid = hike["id"]
        park_fee = fees["parks"].get(hike["park_code"])
        if park_fee is None:
            raise ValueError(f"No entry_fee_vehicle for {hike['park_code']} in nps_fees.json")
        permit = fees["permits"].get(hid)
        if permit is None:
            raise ValueError(f"No permit row for {hid} in nps_fees.json")
        lodging = {q: gsa.quarter_rates(hike, gsa_rows, q) for q in (1, 2, 3, 4)}
        for city in CITY_AIRPORT:
            t = travel.get((hid, city))
            if t is None:
                raise ValueError(f"Missing travel row for {hid}/{city}; run travel.py first")
            gas_price = gas.trip_gas(city, hike["state"], gas_prices)
            for quarter in (1, 2, 3, 4):
                fare, year = lookup_fare_or_drive(dot, CITY_AIRPORT[city], t["airport"], quarter, hid, city, missing_fares)
                if year:
                    fare_years.add(year)
                nightly, meals, _ = lodging[quarter]
                costs.append({"hike_id": hid, "city": city, "quarter": quarter,
                              "fare_one_way": fare, "car_per_day": car[quarter], "drive_mi": float(t["drive_mi"]),
                              "gas_per_gal": gas_price, "mpg": mpg, "lodging_per_night": round(nightly),
                              "meals_per_day": meals, "entry_fee_vehicle": float(park_fee["entry_fee_vehicle"]),
                              "permit_fee": permit_fee_for_quarter(permit, quarter)})
    ensure_finite(costs, FIELDS)
    return costs, fare_years


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fees", type=Path, default=HERE / "nps_fees.json")
    parser.add_argument("--inputs", type=Path, default=HERE / "cost_inputs.json")
    args = parser.parse_args()

    hike_rows = hikes()
    travel_rows = read_json(DATA / "travel.json")
    wanted = {normalize(name) for name in AIRPORT_CITY.values()}
    # Keep only rows between airports we use, and only the columns fare_lookup reads: it scans every row per lookup.
    dot = []
    for r in dot_rows():
        if any(w in normalize(r.get("city1", "")) for w in wanted) and any(w in normalize(r.get("city2", "")) for w in wanted):
            dot.append({k: r.get(k) for k in ("year", "quarter", "city1", "city2", "fare")})
    dot_as_of = date.fromtimestamp((RAW / "dot-table6.json").stat().st_mtime).isoformat()
    gsa_rows = gsa.read_rows(gsa.download())
    areas = {gas.area_for_state(s) for s in gas.CITY_STATE.values()} | {gas.area_for_state(h["state"]) for h in hike_rows}
    gas_prices = gas.prices(areas)
    fees = read_json(args.fees)
    inputs = read_json(args.inputs)

    missing: list[str] = []
    costs, fare_years = build_cost(hike_rows, travel_rows, dot, gsa_rows, gas_prices, fees, inputs, missing)
    sources = build_sources(inputs, car_by_quarter(inputs), fare_years, bool(missing), gas_prices, dot_as_of)
    print(f"{len(missing)} fare rows have no DOT market value; those rows are drive-only:", *sorted(set(missing)), sep="\n  ")
    write_json(DATA / "cost.json", costs)
    write_json(ROOT / "data" / "processed" / "lane2" / "cost_sources.json", sources)
    print(f"Wrote {len(costs)} cost rows and {len(sources)} cost sources")


if __name__ == "__main__":
    main()
