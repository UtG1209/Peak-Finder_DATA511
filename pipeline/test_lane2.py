"""Offline unit tests for lane 2 source parsing and data-contract conversions."""
import unittest
import json
from unittest.mock import patch

from lane2_common import ROOT

import cost
from cost import (_request_eia, eia_code, gas_for_trip, gsa_rates_for_hike, load_cost_inputs, lookup_fare_or_drive,
                  mean_of_latest, parse_gsa_rows, permit_fee_for_quarter, rental_car_per_day)
from profiles import build_all, convert_route, profile_config
from travel import (AIRPORTS, DOT_TABLE6, default_travel_mode, fare_lookup,
                    haversine_m, merge_travel_rows, pick_destination_airport)


class TravelTests(unittest.TestCase):
    def test_dot_table6_uses_the_official_dataset(self):
        self.assertEqual(DOT_TABLE6, "https://data.transportation.gov/resource/yj5y-b2ir.json")

    def test_dot_table6_known_fare_and_directionless_pair(self):
        rows = [
            {"year": "2025", "quarter": "3", "city1": "Las Vegas, NV", "city2": "Seattle, WA", "fare": "169.78"},
            {"year": "2024", "quarter": "3", "city1": "Seattle, WA", "city2": "Las Vegas, NV", "fare": "150.00"},
        ]
        self.assertEqual(fare_lookup(rows, "SEA", "LAS", 3), (169.78, 2025))

    @unittest.skipUnless((ROOT / "data" / "raw" / "lane2" / "dot-table6.json").exists(), "needs the cached DOT file")
    def test_real_dot_file_has_the_known_sea_las_fare(self):
        from travel import dot_rows
        self.assertEqual(fare_lookup(dot_rows(), "SEA", "LAS", 3)[0], 169.78)

    def test_haversine_uses_lon_lat(self):
        self.assertAlmostEqual(haversine_m((-122.0, 47.0), (-122.0, 48.0)), 111_195, delta=100)

    def test_no_fare_airport_fallback_never_uses_the_home_airport(self):
        hike = {"trailhead": {"lon": AIRPORTS["ATL"][1], "lat": AIRPORTS["ATL"][0]}}
        destination = pick_destination_airport(hike, "ATL", lambda _origin, _dest: False)
        self.assertTrue(destination)
        self.assertNotEqual(destination, "ATL")

    def test_destination_airport_can_use_dot_market_near_smokies(self):
        hike = {"trailhead": {"lon": AIRPORTS["TYS"][1], "lat": AIRPORTS["TYS"][0]}}
        destination = pick_destination_airport(hike, "ATL", lambda origin, dest: origin == "ATL" and dest == "TYS")
        self.assertEqual(destination, "TYS")

    def test_drive_is_default_when_no_complete_fare_market_exists(self):
        self.assertEqual(default_travel_mode(12, 4, False), "drive")
        self.assertEqual(default_travel_mode(12, 4, True), "fly")
        self.assertEqual(default_travel_mode(4, 12, True), "drive")

    def test_selective_travel_update_preserves_other_hike_rows(self):
        old = [{"hike_id": "a", "city": "SEA", "drive_hr": 4},
               {"hike_id": "b", "city": "SEA", "drive_hr": 8}]
        updated = [{"hike_id": "a", "city": "SEA", "drive_hr": 5}]
        self.assertEqual(merge_travel_rows(old, updated), [old[1], updated[0]])


class CostTests(unittest.TestCase):
    def test_eia_retries_transient_gateway_failures(self):
        responses = [type("Response", (), {"status_code": 504})(), type("Response", (), {"status_code": 200})()]
        with patch("cost.requests.get", side_effect=responses) as request, patch("cost.time.sleep") as sleep:
            response = _request_eia({"facets[duoarea][]": "R30"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(request.call_count, 2)
        sleep.assert_called_once_with(1)

    def test_missing_dot_fare_is_drive_only_zero_not_a_carried_placeholder(self):
        missing = []
        self.assertEqual(lookup_fare_or_drive([], "ATL", "LAS", 1, "alum-cave-leconte", "ATL", missing), (0.0, 0))
        self.assertEqual(len(missing), 1)
        self.assertIn("alum-cave-leconte/ATL/Q1", missing[0])

    def test_seasonal_permit_processing_fee_is_quarter_specific(self):
        config = {"permit_fee": 0, "quarterly_permit_fee": {"2": 2, "3": 2}}
        self.assertEqual(permit_fee_for_quarter(config, 1), 0)
        self.assertEqual(permit_fee_for_quarter(config, 2), 2)
        self.assertEqual(permit_fee_for_quarter(config, 3), 2)
        self.assertEqual(permit_fee_for_quarter(config, 4), 0)

    def test_no_assumed_price_constants_are_left_in_the_cost_module(self):
        for name in ("CAR_PER_DAY", "MPG", "MEAL_ASSUMPTION"):
            self.assertFalse(hasattr(cost, name), name)

    def test_eia_region_is_the_state_series_when_published_else_the_padd(self):
        self.assertEqual(eia_code("WA"), "SWA")
        self.assertEqual(eia_code("CA"), "SCA")
        self.assertEqual(eia_code("UT"), "R40")
        self.assertEqual(eia_code("AZ"), "R50")
        self.assertEqual(eia_code("TN"), "R20")
        self.assertEqual(eia_code("NC"), "R10")
        self.assertEqual(eia_code("FL"), "SFL")

    def test_every_hike_and_home_state_has_an_eia_region(self):
        hikes = json.loads((ROOT / "app" / "public" / "data" / "hikes.json").read_text(encoding="utf-8"))
        for state in {h["state"] for h in hikes} | set(cost.CITY_STATE.values()):
            self.assertRegex(eia_code(state), r"^(R[1-5]0|S[A-Z]{2})$", state)

    def test_gas_for_a_trip_is_the_simple_mean_of_the_two_ends(self):
        self.assertEqual(gas_for_trip(4.00, 3.00), 3.50)
        self.assertEqual(gas_for_trip(3.331, 3.332), 3.33)

    def test_mean_of_latest_uses_only_the_newest_52_weeks(self):
        entries = [(f"2026-{i:03d}", 1.0) for i in range(52)] + [("2024-old", 99.0)]
        mean, oldest, newest = mean_of_latest(entries, 52)
        self.assertEqual((mean, oldest, newest), (1.0, "2026-051", "2026-000"))

    def test_rental_car_is_the_mean_of_the_two_companies_for_that_quarter(self):
        inputs = {"rental_car": {
            "avis": {"quarters": {"3": {"value": 73.30}}},
            "hertz": {"quarters": {"3": {"value": 64.21}}}}}
        self.assertEqual(rental_car_per_day(inputs, 3), 68.76)

    def test_cost_inputs_file_has_four_dated_quarters_per_company_and_a_dated_mpg(self):
        inputs = load_cost_inputs()
        for company in ("avis", "hertz"):
            quarters = inputs["rental_car"][company]["quarters"]
            self.assertEqual(sorted(quarters), ["1", "2", "3", "4"])
            for q in quarters.values():
                self.assertTrue(q["url"].startswith("https://www.sec.gov/"))
                self.assertRegex(q["filed"], r"^\d{4}-\d{2}-\d{2}$")
                self.assertTrue(40 < q["value"] < 100)
        self.assertTrue(20 < inputs["fuel_economy"]["mpg"] < 35)
        self.assertRegex(inputs["fuel_economy"]["checked"], r"^\d{4}-\d{2}-\d{2}$")


def gsa_sheet():
    header = [None, "STATE", "DESTINATION", "COUNTY/LOCATION DEFINED", "SEASON BEGIN", "SEASON END", "FY26 Lodging Rate", "FY26 M&IE"]
    return [
        [None, "FY2026 Per Diem Rates"],
        header,
        [None, None, "Standard CONUS rate applies to all counties not specifically listed.", None, None, "", 110, 68],
        [1, "UT", "Moab", "Grand", "October 1", "October 31", 221, 86],
        [2, "UT", "Moab", "Grand", "November 1", "February 28", 110, 86],
        [3, "UT", "Moab", "Grand", "March 1", "September 30", 212, 86],
        [4, "AZ", "Grand Canyon / Flagstaff", "Coconino / Yavapai less the city of Sedona", "", "", 144, 80],
    ]


class GsaTests(unittest.TestCase):
    def setUp(self):
        self.table = parse_gsa_rows(gsa_sheet())

    def test_standard_rate_row_is_read_from_the_file(self):
        self.assertEqual(self.table["standard"], {"lodging": 110.0, "mie": 68.0})

    def test_seasonal_lodging_is_the_mean_of_the_quarters_calendar_months(self):
        hike = {"id": "arch", "state": "UT", "aqi_county": {"name": "Grand County, UT"}}
        lodging, mie, place = gsa_rates_for_hike(hike, self.table, 1)
        self.assertEqual((lodging, mie, place), ((110 + 110 + 212) / 3, 86.0, "Moab"))
        self.assertEqual(gsa_rates_for_hike(hike, self.table, 4)[0], (221 + 110 + 110) / 3)

    def test_county_list_with_a_less_clause_matches_the_first_name(self):
        hike = {"id": "bat", "state": "AZ", "aqi_county": {"name": "Coconino County, AZ"}}
        self.assertEqual(gsa_rates_for_hike(hike, self.table, 2)[:2], (144.0, 80.0))

    def test_unlisted_county_gets_the_standard_conus_lodging_and_meals(self):
        hike = {"id": "zion", "state": "UT", "aqi_county": {"name": "Washington County, UT"}}
        self.assertEqual(gsa_rates_for_hike(hike, self.table, 3), (110.0, 68.0, "Standard CONUS rate"))

    def test_a_county_name_inside_another_name_is_not_a_match(self):
        hike = {"id": "x", "state": "UT", "aqi_county": {"name": "Gran County, UT"}}
        self.assertEqual(gsa_rates_for_hike(hike, self.table, 3)[2], "Standard CONUS rate")

    @unittest.skipUnless((ROOT / "data" / "raw" / "lane2" / "gsa-fy2026-master.xlsx").exists(), "needs the cached GSA file")
    def test_real_file_has_the_federal_standard_rate(self):
        table = cost.load_gsa_master()
        self.assertEqual(table["standard"], {"lodging": 110.0, "mie": 68.0})


class FeeSourceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fees = json.loads((ROOT / "pipeline" / "nps_fees.json").read_text(encoding="utf-8"))

    def test_final_23_parks_have_sourced_vehicle_fee_records(self):
        hikes = json.loads((ROOT / "app" / "public" / "data" / "hikes.json").read_text(encoding="utf-8"))
        for hike in hikes:
            with self.subTest(hike=hike["id"]):
                fee = self.fees["parks"].get(hike["park_code"])
                self.assertIsNotNone(fee)
                self.assertIsInstance(fee.get("entry_fee_vehicle"), (int, float))
                self.assertTrue(fee.get("url", "").startswith("https://www.nps.gov/"))

    def test_final_23_hikes_have_explicit_sourced_permit_rows(self):
        hikes = json.loads((ROOT / "app" / "public" / "data" / "hikes.json").read_text(encoding="utf-8"))
        for hike in hikes:
            with self.subTest(hike=hike["id"]):
                permit = self.fees["permits"].get(hike["id"])
                self.assertIsNotNone(permit)
                self.assertIsInstance(permit.get("permit_fee"), (int, float))
                self.assertTrue(permit.get("url", "").startswith("https://www.nps.gov/"))

    def test_timed_entry_fees_are_seasonal_and_award_fees_remain_excluded(self):
        for hike_id in ("emerald-lake", "longs-peak"):
            self.assertEqual(self.fees["permits"][hike_id]["quarterly_permit_fee"], {"2": 2, "3": 2})
        self.assertEqual(self.fees["permits"]["angels-landing"]["permit_fee"], 6)
        self.assertIn("not modelled", self.fees["permits"]["angels-landing"]["note"])
        self.assertEqual(self.fees["permits"]["half-dome"]["permit_fee"], 10)
        self.assertIn("not modelled", self.fees["permits"]["half-dome"]["note"])


DATA_DIR = ROOT / "app" / "public" / "data"


def read_data(name):
    return json.loads((DATA_DIR / name).read_text(encoding="utf-8"))


class PublishedPriceTests(unittest.TestCase):
    """The committed cost.json, travel.json and meta.json hold no assumed price."""

    @classmethod
    def setUpClass(cls):
        cls.cost = read_data("cost.json")
        cls.travel = read_data("travel.json")
        cls.sources = read_data("meta.json")["cost_sources"]
        cls.inputs = load_cost_inputs()

    def test_drive_speed_implied_by_ors_is_a_real_road_speed(self):
        for row in self.travel:
            with self.subTest(row=f"{row['hike_id']}/{row['city']}"):
                mph = row["drive_mi"] / row["drive_hr"]
                self.assertTrue(30 <= mph <= 70, f"{mph:.1f} mph")

    def test_car_per_day_is_the_sourced_quarter_figure_never_a_round_number(self):
        for row in self.cost:
            self.assertEqual(row["car_per_day"], rental_car_per_day(self.inputs, row["quarter"]))
            self.assertNotEqual(row["car_per_day"], 60)

    def test_mpg_is_the_epa_figure_never_25(self):
        self.assertEqual({row["mpg"] for row in self.cost}, {self.inputs["fuel_economy"]["mpg"]})

    def test_gas_price_is_in_a_plausible_range_and_differs_by_trip(self):
        prices = {row["gas_per_gal"] for row in self.cost}
        self.assertTrue(all(2.0 <= price <= 7.0 for price in prices))
        self.assertGreater(len(prices), 20)

    @unittest.skipUnless((ROOT / "data" / "raw" / "lane2" / "eia").exists(), "needs the cached EIA files")
    def test_gas_price_is_the_mean_of_the_home_and_park_region(self):
        hikes = {h["id"]: h for h in read_data("hikes.json")}
        weekly = {}
        for row in self.cost:
            home = eia_code(cost.CITY_STATE[row["city"]])
            park = eia_code(hikes[row["hike_id"]]["state"])
            for code in (home, park):
                if code not in weekly:
                    weekly[code] = mean_of_latest(cost.fetch_gas(code), 52)[0]
            with self.subTest(row=f"{row['hike_id']}/{row['city']}"):
                self.assertEqual(row["gas_per_gal"], gas_for_trip(weekly[home], weekly[park]))

    @unittest.skipUnless((ROOT / "data" / "raw" / "lane2" / "gsa-fy2026-master.xlsx").exists(), "needs the cached GSA file")
    def test_meals_and_lodging_come_from_the_gsa_file_for_every_row(self):
        table = cost.load_gsa_master()
        hikes = {h["id"]: h for h in read_data("hikes.json")}
        for row in self.cost:
            lodging, mie, _ = gsa_rates_for_hike(hikes[row["hike_id"]], table, row["quarter"])
            with self.subTest(row=f"{row['hike_id']}/Q{row['quarter']}"):
                self.assertEqual(row["meals_per_day"], mie)
                self.assertEqual(row["lodging_per_night"], round(lodging))

    def test_cost_sources_have_no_assumption_and_each_is_complete_and_dated(self):
        legacy = self.sources["assumed"]
        self.assertNotIn("assumption", json.dumps(legacy).lower())
        self.assertEqual(legacy["url"], self.sources["car"]["url"])
        for key in ("fare", "lodging", "gas", "mpg", "car", "fees"):
            source = self.sources[key]
            with self.subTest(source=key):
                self.assertTrue(source["label"] and source["detail"])
                self.assertTrue(source["url"].startswith("https://"))
                self.assertRegex(source["detail"], r"as of \d{4}-\d{2}-\d{2}")

    def test_no_fee_is_left_unverified(self):
        fees = json.loads((ROOT / "pipeline" / "nps_fees.json").read_text(encoding="utf-8"))
        self.assertNotIn("UNVERIFIED", json.dumps(fees))


class SmokiesParkingTagTests(unittest.TestCase):
    """The one-day Smokies parking tag ($5) is a real per-vehicle fee on both Smokies hikes, kept in permit_fee."""

    def test_both_smokies_hikes_carry_the_five_dollar_daily_tag_with_its_page_and_date(self):
        fees = json.loads((ROOT / "pipeline" / "nps_fees.json").read_text(encoding="utf-8"))
        for hike_id in ("alum-cave-leconte", "clingmans-dome"):
            permit = fees["permits"][hike_id]
            self.assertEqual(permit["permit_fee"], 5, hike_id)
            self.assertEqual(permit["url"], "https://www.nps.gov/grsm/planyourvisit/fees.htm")
            self.assertIn("parking tag", permit["note"])
            self.assertRegex(permit["note"], r"Checked 2026-\d{2}-\d{2}")

    def test_published_cost_rows_for_the_smokies_hikes_have_the_tag_and_no_other_hike_gets_it(self):
        for row in read_data("cost.json"):
            expected = 5 if row["hike_id"] in ("alum-cave-leconte", "clingmans-dome") else None
            if expected is not None:
                self.assertEqual(row["permit_fee"], expected, row["hike_id"])
            elif row["hike_id"] not in ("angels-landing", "half-dome", "emerald-lake", "longs-peak"):
                self.assertEqual(row["permit_fee"], 0, row["hike_id"])


class ProfileTests(unittest.TestCase):
    def test_profile_scale_uses_one_way_nps_length_for_round_trip(self):
        hike = {"id": "angels-landing", "length_mi": 5.4, "length_type": "round-trip", "route_type": "out-and-back",
                "trailhead": {"name": "The Grotto"}, "end": {"name": "Summit"}}
        raw = [[-112.95, 37.25, 0, 1000], [-112.945, 37.255, 1650, 1200], [-112.94, 37.26, 3307, 1300]]
        profile = convert_route(hike, raw)
        self.assertAlmostEqual(profile["scale"], (5.4 * 1609.344 / 2) / 3307, places=3)
        self.assertEqual(profile["scale"], profile["nps_length_m"] / profile["osm_length_m"])
        self.assertEqual(profile["checkpoints"][0]["dist_m"], 0)
        self.assertEqual(profile["checkpoints"][-1]["dist_m"], 3307)

    def test_generated_profile_config_has_nested_bboxes_and_requested_endpoints(self):
        hike = {"name": "Long Hike", "length_mi": 10, "trailhead": {"name": "Start", "lat": 40, "lon": -110},
                "end": {"name": "End", "lat": 40.05, "lon": -109.95}}
        cfg = profile_config(hike, "profile-long-hike")
        self.assertEqual(cfg["start"]["name"], "Start")
        self.assertEqual(cfg["end"]["name"], "End")
        self.assertTrue(cfg["bounds"]["wide"][0] < cfg["bounds"]["mid"][0])
        self.assertEqual(cfg["bounds"]["mid"], cfg["bounds"]["core"])

    def test_from_kit_override_rebuilds_profile_even_when_walk_profile_exists(self):
        hike = {"id": "fairy-falls-grand-prismatic", "walk_path": "walks/fairy_falls_grand_prismatic/"}
        with patch("profiles.profile_from_walk", return_value={"source": "walk"}), \
             patch("profiles.run_kit", return_value={"source": "kit"}) as run_kit:
            result = build_all([hike], from_kit_ids={hike["id"]})
        self.assertEqual(result, [{"source": "kit"}])
        run_kit.assert_called_once_with(hike, False)


if __name__ == "__main__":
    unittest.main()
