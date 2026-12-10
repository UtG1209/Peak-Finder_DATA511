"""Tests for apply_foliage.py (text parts only; tiles need numpy). Standard library only:
python3 -m unittest discover -s pipeline/walks -v"""
import json
import unittest

import apply_foliage as af

SEASONS = {"default": "by_month", "labels": {}, "map": {
    "winter": {"overlay": True, "paint": {"hue": 0}, "sky": {}, "shade": {"x": 1}},
    "spring": {"overlay": True, "paint": {"hue": 6}, "sky": {}, "shade": None},
    "summer": {"overlay": False, "paint": {"saturation": 0.12, "hue": 8}, "sky": {"a": 1}, "shade": None},
    "autumn": {"overlay": False, "paint": {"saturation": 0.18, "hue": 0}, "sky": {"a": 1}, "shade": None}}, "note": "illustrative"}
PAGE = "<script>\nconst X = 1;\nconst SEASONS = %s; // null, or {default, labels, map: {season: {overlay, paint, sky}}, note}\nconst Y = 2;\n</script>"
PAINT = {"summer": {"alpha": 0.2, "band_m": [800, 1600], "colour_a": [1, 2, 3], "colour_b": [4, 5, 6], "paint": {"saturation": 0.1, "hue": 8}},
         "autumn": {"alpha": 0, "paint": {"saturation": 0.07, "hue": 0}}}


def page():
    return PAGE % json.dumps(SEASONS, separators=(",", ":"))


class PatchSeasons(unittest.TestCase):
    def test_changes_only_summer_and_autumn_overlay_and_paint(self):
        out = af.patch_seasons(page(), PAINT)
        s = af.page_seasons(out)
        self.assertTrue(s["map"]["summer"]["overlay"])
        self.assertFalse(s["map"]["autumn"]["overlay"])
        self.assertEqual(s["map"]["summer"]["paint"], PAINT["summer"]["paint"])
        self.assertEqual(s["map"]["summer"]["sky"], {"a": 1})
        self.assertEqual({k: s["map"][k] for k in ("winter", "spring")}, {k: SEASONS["map"][k] for k in ("winter", "spring")})
        self.assertEqual(out.replace(out.split("\n")[2], ""), page().replace(page().split("\n")[2], ""))
        self.assertIn("; // null, or", out)

    def test_idempotent(self):
        once = af.patch_seasons(page(), PAINT)
        self.assertEqual(af.patch_seasons(once, PAINT), once)

    def test_own_values_round_trip_byte_identical_on_every_real_walk(self):
        for w in json.loads((af.WALKS / "manifest.json").read_text())["walks"]:
            html = (af.WALKS / w / "index.html").read_text(encoding="utf-8")
            s = af.page_seasons(html)["map"]
            own = {n: {"paint": s[n]["paint"], **({"band_m": 1} if s[n]["overlay"] else {})} for n in af.TINTED}
            self.assertEqual(af.patch_seasons(html, own), html, w)

    def test_check_runs_text_only_on_every_walk(self):
        if not af.foliage.OUT.exists():
            self.skipTest("foliage.json not built")
        for w in json.loads((af.WALKS / "manifest.json").read_text())["walks"]:
            self.assertIsInstance(af.check(w), list)


if __name__ == "__main__":
    unittest.main()
