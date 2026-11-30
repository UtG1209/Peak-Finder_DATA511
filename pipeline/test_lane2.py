"""Offline unit tests for lane 2 source parsing and data-contract conversions."""
import unittest
import json
from unittest.mock import patch

from lane2_common import ROOT

from cost import _request_eia, gsa_rates_for_hike, lookup_fare_or_drive, permit_fee_for_quarter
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

    def test_gsa_monthly_rates_are_selected_by_quarter(self):
        hike = {"id": "zion", "state": "UT", "park_name": "Zion", "aqi_county": {"name": "Washington County, UT"}}
        rows = [{"City": "Springdale", "State": "UT", "County": "Washington", "Jan": "110", "Feb": "110", "Mar": "110",
                 "Apr": "110", "May": "110", "Jun": "110", "Jul": "110", "Aug": "110", "Sep": "110",
                 "Oct": "110", "Nov": "110", "Dec": "110", "Meals": "68"}]
        self.assertEqual(gsa_rates_for_hike(hike, rows, 3)[:2], (110.0, 68.0))
        self.assertEqual(gsa_rates_for_hike(hike, rows, 4)[:2], (110.0, 68.0))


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
