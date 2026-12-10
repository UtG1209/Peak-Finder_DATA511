"""Offline unit tests for lane 2 source parsing and data-contract conversions."""
import csv
import json
import re
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

from lane2_common import ROOT

import gas
import gsa
from cost import car_by_quarter, lookup_fare_or_drive, permit_fee_for_quarter
from profiles import build_all, convert_route, profile_config, prune_profiles
from travel import (AIRPORTS, DOT_TABLE6, apply_drive_extras, default_travel_mode, fare_lookup,
                    haversine_m, merge_travel_rows, pick_destination_airport, read_drive_extras)

DATA = ROOT / "app" / "public" / "data"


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

    def test_selective_travel_update_drops_rows_of_removed_hikes(self):
        old = [{"hike_id": "gone", "city": "SEA", "drive_hr": 4},
               {"hike_id": "b", "city": "SEA", "drive_hr": 8}]
        updated = [{"hike_id": "a", "city": "SEA", "drive_hr": 5}]
        self.assertEqual(merge_travel_rows(old, updated, {"a", "b"}), [old[1], updated[0]])


    def test_drive_extras_add_the_same_hours_to_both_modes(self):
        rows = [{"hike_id": "a", "city": "SEA", "drive_mi": 100, "drive_hr": 2.0, "fly_drive_hr": 5.0, "default_mode": "drive"},
                {"hike_id": "b", "city": "SEA", "drive_mi": 50, "drive_hr": 1.0, "fly_drive_hr": 4.0, "default_mode": "drive"}]
        out = apply_drive_extras(rows, {"a": (7.05, 0.46)})
        self.assertEqual((out[0]["drive_mi"], out[0]["drive_hr"], out[0]["fly_drive_hr"]), (107, 2.5, 5.5))
        self.assertEqual(out[1], rows[1])

    def test_published_travel_is_the_routed_rows_plus_the_extras(self):
        routed = json.loads((ROOT / "data" / "processed" / "lane2" / "travel_routed.json").read_text(encoding="utf-8"))
        published = json.loads((DATA / "travel.json").read_text(encoding="utf-8"))
        self.assertEqual(apply_drive_extras(routed, read_drive_extras()), published)

    def test_drive_speeds_are_plausible(self):
        # Longs Peak from Denver is 66 mi of mountain road in 2 h.
        slow_ok = {("longs-peak", "DEN")}
        for row in json.loads((DATA / "travel.json").read_text(encoding="utf-8")):
            speed = row["drive_mi"] / row["drive_hr"]
            low = 30 if (row["hike_id"], row["city"]) in slow_ok else 35
            with self.subTest(hike=row["hike_id"], city=row["city"]):
                self.assertTrue(low <= speed <= 70, speed)


class CostTests(unittest.TestCase):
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

    def test_rental_car_is_the_mean_of_avis_and_hertz(self):
        inputs = {"car": {"quarters": {"1": {"avis": 66.62, "hertz": 57.00}, "3": {"avis": 73.30, "hertz": 64.21}}}}
        self.assertEqual(car_by_quarter(inputs), {1: 61.81, 3: 68.76})


class GasTests(unittest.TestCase):
    def test_state_series_first_then_padd_region(self):
        self.assertEqual(gas.area_for_state("WA"), "SWA")
        self.assertEqual(gas.area_for_state("AZ"), "R50")
        self.assertEqual(gas.area_for_state("TN"), "R20")
        self.assertEqual(gas.area_for_state("DC"), "R1Y")
        self.assertEqual(gas.area_for_state("ME"), "R1X")
        with self.assertRaises(ValueError):
            gas.area_for_state("XX")

    def test_mean_of_the_latest_52_weeks(self):
        rows = [(date(2025, 1, 1), 9.0)] + [(date(2026, 1, 1), 3.0)] * 51 + [(date(2026, 11, 30), 4.0)]
        self.assertEqual(gas.latest_mean(rows), (3.02, date(2026, 1, 1), date(2026, 11, 30)))

    def test_trip_price_is_the_mean_of_home_and_park(self):
        prices = {"SWA": (4.50, None, None), "R40": (3.30, None, None)}
        self.assertEqual(gas.trip_gas("SEA", "UT", prices), 3.90)


class GsaTests(unittest.TestCase):
    rows = [
        {"state": None, "destination": None, "counties": "", "begin": date(2026, 10, 1), "end": date(2027, 9, 30), "lodging": 113.0, "mie": 68.0},
        {"state": "AZ", "destination": "Grand Canyon / Flagstaff", "counties": "Coconino / Yavapai less the city of Sedona",
         "begin": date(2026, 10, 1), "end": date(2026, 10, 31), "lodging": 152.0, "mie": 80.0},
        {"state": "AZ", "destination": "Grand Canyon / Flagstaff", "counties": "Coconino / Yavapai less the city of Sedona",
         "begin": date(2026, 11, 1), "end": date(2027, 9, 30), "lodging": 113.0, "mie": 80.0},
    ]

    def test_county_names_drop_the_exceptions(self):
        self.assertEqual(gsa.county_names("Coconino / Yavapai less the city of Sedona"), ["coconino", "yavapai"])

    def test_quarter_lodging_is_weighted_by_days(self):
        hike = {"id": "bright-angel-trail", "state": "AZ", "aqi_county": {"name": "Coconino County, AZ"}}
        nightly, mie, destination = gsa.quarter_rates(hike, self.rows, 4)
        self.assertAlmostEqual(nightly, (152 * 31 + 113 * 61) / 92)
        self.assertEqual((mie, destination), (80.0, "Grand Canyon / Flagstaff"))

    def test_unlisted_county_gets_the_standard_conus_rate(self):
        hike = {"id": "mesa-arch", "state": "UT", "aqi_county": {"name": "San Juan County, UT"}}
        self.assertEqual(gsa.quarter_rates(hike, self.rows, 2), (113.0, 68.0, "Standard CONUS rate"))


class PublishedCostTests(unittest.TestCase):
    """No assumed price: every value in cost.json has a dated source in meta.cost_sources."""

    @classmethod
    def setUpClass(cls):
        cls.cost = json.loads((DATA / "cost.json").read_text(encoding="utf-8"))
        cls.sources = json.loads((DATA / "meta.json").read_text(encoding="utf-8"))["cost_sources"]

    def test_every_input_has_a_source_with_a_link_and_a_date(self):
        self.assertEqual(set(self.sources), {"fare", "lodging", "gas", "mpg", "car", "fees"})
        for key, source in self.sources.items():
            with self.subTest(source=key):
                self.assertTrue(source["label"])
                self.assertTrue(source["url"].startswith("https://"))
                self.assertRegex(source["detail"], r"20\d\d")

    def test_no_old_assumption_is_left(self):
        for row in self.cost:
            self.assertNotEqual(row["car_per_day"], 60)
            self.assertNotEqual(row["mpg"], 25)
        self.assertNotIn("assum", json.dumps(self.sources).lower())

    def test_inputs_fall_in_plausible_bounds(self):
        for row in self.cost:
            with self.subTest(hike=row["hike_id"], city=row["city"], quarter=row["quarter"]):
                self.assertTrue(40 <= row["car_per_day"] <= 120)
                self.assertTrue(15 <= row["mpg"] <= 40)
                self.assertTrue(2.5 <= row["gas_per_gal"] <= 6.5)
                self.assertTrue(60 <= row["lodging_per_night"] <= 600)
                self.assertTrue(50 <= row["meals_per_day"] <= 120)

    def test_rental_car_matches_the_hand_kept_inputs(self):
        inputs = json.loads((ROOT / "pipeline" / "cost_inputs.json").read_text(encoding="utf-8"))
        car = car_by_quarter(inputs)
        for row in self.cost:
            self.assertEqual(row["car_per_day"], car[row["quarter"]])
            self.assertEqual(row["mpg"], inputs["mpg"]["value"])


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

    def test_no_fee_is_left_unverified(self):
        self.assertNotIn("UNVERIFIED", json.dumps(self.fees))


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


class ProfilePruneTests(unittest.TestCase):
    def test_profiles_of_hikes_not_in_the_roster_are_deleted(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            for name in ("kept", "gone"):
                (folder / f"{name}.json").write_text("{}", encoding="utf-8")
            self.assertEqual([p.stem for p in prune_profiles(folder, {"kept"})], ["gone"])
            self.assertEqual([p.stem for p in folder.glob("*.json")], ["kept"])


class DifficultyTests(unittest.TestCase):
    def test_thresholds_and_one_way_doubling(self):
        from hikes import difficulty_label, difficulty_score
        self.assertEqual(difficulty_label(49.9), "easy")
        self.assertEqual(difficulty_label(50), "moderate")
        self.assertEqual(difficulty_label(99.9), "moderate")
        self.assertEqual(difficulty_label(100), "hard")
        self.assertAlmostEqual(difficulty_score(5, "round-trip", 1000), 100)
        self.assertAlmostEqual(difficulty_score(2.5, "one-way", 1000), 100)
        self.assertAlmostEqual(difficulty_score(5, "loop", 1000), 100)

    def test_only_zion_narrows_is_overridden_with_a_reason(self):
        rows = list(csv.DictReader((ROOT / "pipeline" / "catalogue" / "hike_fields.csv").open(encoding="utf-8", newline="")))
        over = {r["id"]: r for r in rows if r["difficulty_basis"] != "formula"}
        self.assertEqual(list(over), ["zion-narrows"])
        self.assertTrue(over["zion-narrows"]["difficulty_basis"].startswith("override: "))
        self.assertEqual(over["zion-narrows"]["difficulty"], "hard")
