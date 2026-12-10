"""Tests for foliage.py (pure parts) and the make_config.py hook. Standard library only:
python3 -m unittest discover -s pipeline/walks -v"""
import json
import unittest

import foliage as fo
import make_config as mc

HARDWOOD = {"forest_share": 0.95, "decid_share": 0.8}
CONIFER = {"forest_share": 0.9, "decid_share": 0.05}
DESERT = {"forest_share": 0.02, "decid_share": 0.0}


class SeasonPaint(unittest.TestCase):
    def test_eastern_hardwoods_get_a_strong_orange_red_autumn(self):
        p = fo.season_paint(HARDWOOD, {"summer": 0.85, "oct": 0.68, "drop": 0.2}, [800, 1500], -83.5)
        self.assertAlmostEqual(p["autumn"]["alpha"], 0.224, places=3)  # 0.35 * 0.8 * 0.2 / 0.25
        self.assertEqual(p["autumn"]["colour_a"], list(fo.AUTUMN_EAST[0]))
        self.assertEqual(p["autumn"]["band_m"], [800, 1500])
        self.assertEqual(p["autumn"]["paint"]["hue"], 0)
        self.assertEqual(p["autumn"]["paint"]["saturation"], 0.18)
        self.assertEqual(p["summer"]["paint"]["hue"], 8)
        self.assertEqual(p["summer"]["alpha"], 0.3)  # greenness 0.85 -> 0.38, capped

    def test_western_deciduous_turns_yellow(self):
        p = fo.season_paint(HARDWOOD, {"summer": 0.7, "oct": 0.5, "drop": 0.29}, [2000, 2600], -110.4)
        self.assertEqual(p["autumn"]["colour_a"], list(fo.AUTUMN_WEST[0]))
        self.assertEqual(p["autumn"]["alpha"], 0.3)  # capped

    def test_conifers_keep_summer_green_and_get_no_autumn_tint(self):
        p = fo.season_paint(CONIFER, {"summer": 0.7, "oct": 0.66, "drop": 0.06}, [1800, 2700], -118.7)
        self.assertEqual(p["autumn"]["alpha"], 0)
        self.assertNotIn("band_m", p["autumn"])
        self.assertGreater(p["summer"]["alpha"], 0.05)
        self.assertIn("band_m", p["summer"])

    def test_desert_gets_grading_only_and_no_green_hue(self):
        p = fo.season_paint(DESERT, {"summer": 0.18, "oct": 0.17, "drop": 0.05}, None, -109.5)
        for s in ("summer", "autumn"):
            self.assertEqual(p[s]["alpha"], 0)
            self.assertFalse(set(fo.TINT_KEYS[:3]) & set(p[s]))
        self.assertEqual(p["summer"]["paint"]["hue"], 0)
        self.assertEqual(p["summer"]["paint"]["saturation"], 0.04)

    def test_no_band_means_no_tint_even_when_green(self):
        p = fo.season_paint(HARDWOOD, {"summer": 0.85, "oct": 0.6, "drop": 0.3}, None, -83.5)
        self.assertEqual((p["summer"]["alpha"], p["autumn"]["alpha"]), (0, 0))

    def test_missing_ndvi_gives_no_tint(self):
        p = fo.season_paint(HARDWOOD, None, [800, 1500], -83.5)
        self.assertEqual((p["summer"]["alpha"], p["autumn"]["alpha"]), (0, 0))

    def test_tints_never_pass_the_cap(self):
        for lc in (HARDWOOD, CONIFER, DESERT, {"forest_share": 1, "decid_share": 1}):
            p = fo.season_paint(lc, {"summer": 1.0, "oct": 0.0, "drop": 1.0}, [0, 100], -80)
            self.assertLessEqual(max(p["summer"]["alpha"], p["autumn"]["alpha"]), fo.ALPHA_CAP)


class Numbers(unittest.TestCase):
    def test_shares(self):
        s = fo.shares({0: 50, 41: 40, 42: 20, 43: 20, 31: 20})
        self.assertEqual(s["pixels"], 100)
        self.assertEqual(s["decid_share"], 0.5)
        self.assertEqual(s["evergreen_share"], 0.3)
        self.assertEqual(s["forest_share"], 0.8)
        self.assertEqual(s["barren"], 0.2)
        self.assertIsNone(fo.shares({0: 9}))

    def test_monthly_curve_uses_mid_dates_and_drops_2020(self):
        comps = [("2019-09-30", 0.8), ("2021-09-30", 0.6), ("2020-10-10", 0.1), ("2019-12-27", 0.3), ("2019-10-16", None)]
        c = fo.monthly_curve(comps)
        self.assertEqual(c[9], 0.7)   # 30 Sep + 8 days = October; 2020 left out
        self.assertEqual(c[0], 0.3)   # 27 Dec + 8 days = January
        self.assertIsNone(c[5])

    def test_ndvi_summary(self):
        curve = [None] * 6 + [0.8, 0.8, 0.8, 0.6, None, None]
        self.assertEqual(fo.ndvi_summary(curve), {"monthly": curve, "summer": 0.8, "oct": 0.6, "drop": 0.25})
        self.assertIsNone(fo.ndvi_summary([None] * 12))

    def test_modis_calls_never_span_2020(self):
        dates = [{"calendar_date": f"{y}-{m:02d}-01"} for y in fo.YEARS for m in range(1, 13)]
        cs = fo.chunks(dates)
        self.assertTrue(all(len(c) <= 10 for c in cs))
        self.assertFalse(any(c[0]["calendar_date"] < "2020" < c[-1]["calendar_date"] for c in cs))
        self.assertEqual(sum(map(len, cs)), len(dates))

    def test_inside_box(self):
        self.assertTrue(fo.inside([-84, 35, -83, 36], -83.5, 35.5))
        self.assertFalse(fo.inside([-84, 35, -83, 36], -82.9, 35.5))

    def test_sinusoidal_inverse(self):
        lat, lon = 35.56, -83.5
        y = fo.SINU_R * fo.math.radians(lat)
        x = fo.SINU_R * fo.math.radians(lon) * fo.math.cos(fo.math.radians(lat))
        lo, la = fo.sinu_to_lonlat(x, y)
        self.assertAlmostEqual(lo, lon, places=6)
        self.assertAlmostEqual(la, lat, places=6)


class MakeConfigHook(unittest.TestCase):
    def test_apply_season_replaces_tint_keeps_sky(self):
        old = {"band_m": [1, 2], "colour_a": [0, 0, 0], "colour_b": [0, 0, 0], "alpha": 0.3, "paint": {"hue": 8}, "sky": {"x": 1}}
        new = {"alpha": 0, "paint": {"hue": 0}}
        self.assertEqual(fo.apply_season(old, new), {"alpha": 0, "paint": {"hue": 0}, "sky": {"x": 1}})

    def test_spec_without_foliage_is_unchanged(self):
        spec = json.loads((mc.ROOT / "pipeline/walks/specs/clingmans_dome.json").read_text())
        spec.pop("foliage", None)
        wash = json.loads((mc.KIT / "mount_washburn.json").read_text())["seasons"]["map"]
        s = mc.season_block(spec)["map"]
        self.assertEqual(s["summer"], wash["summer"])
        self.assertEqual(s["autumn"], wash["autumn"])

    def test_spec_with_foliage_takes_the_foliage_paint(self):
        if not fo.OUT.exists():
            self.skipTest("foliage.json not built")
        walks = json.loads(fo.OUT.read_text())["walks"]
        wid = next((w for w, e in walks.items() if e.get("paint") and (mc.ROOT / f"pipeline/walks/specs/{w}.json").exists()), None)
        if not wid:
            self.skipTest("no walk with a spec in foliage.json")
        spec = json.loads((mc.ROOT / f"pipeline/walks/specs/{wid}.json").read_text())
        spec["foliage"] = True
        s = mc.season_block(spec)["map"]
        for name in ("summer", "autumn"):
            want = walks[wid]["paint"][name]
            self.assertEqual({k: s[name][k] for k in want}, want)
            self.assertIn("sky", s[name])
            if not want["alpha"]:
                self.assertNotIn("band_m", s[name])


if __name__ == "__main__":
    unittest.main()
