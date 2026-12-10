"""Tests for enrich_walk.py (no network). python3 -m unittest discover -s pipeline/walks -v"""
import unittest
from pathlib import Path
from unittest import mock

try:
    import enrich_walk as ew  # needs Pillow, numpy and requests; the CI walks job has none of them
except ImportError as e:
    raise unittest.SkipTest(str(e))

PAGE = """const WIDE = [-78.37482, 38.51579, -78.24817, 38.60744];
const CORE = [-78.35582, 38.53179, -78.26717, 38.59144];
const MID = [-78.36582, 38.52279, -78.25717, 38.60044];
dem: { type: 'raster-dem', encoding: 'terrarium', tileSize: 256, minzoom: 10, maxzoom: 13, bounds: WIDE, tiles: [base + 'dem/{z}/{x}/{y}.webp'] },
demHs: { type: 'raster-dem', encoding: 'terrarium', tileSize: 256, minzoom: 10, maxzoom: 13, bounds: WIDE, tiles: [base + 'dem/{z}/{x}/{y}.webp'] },
imgMid: { type: 'raster', tileSize: 256, minzoom: 13, maxzoom: 14, bounds: MID, tiles: [base + 'img/{z}/{x}/{y}.jpg'] },
imgHigh: { type: 'raster', tileSize: 256, minzoom: 14, maxzoom: 14, bounds: MID, tiles: [base + 'img/{z}/{x}/{y}.jpg'] },
"""


class Enrich(unittest.TestCase):
    def test_bounds_read_from_page(self):
        b = ew.page_bounds(PAGE)
        self.assertEqual(b["CORE"], [-78.35582, 38.53179, -78.26717, 38.59144])

    def test_plan_covers_the_boxes_at_the_step_zooms(self):
        b = ew.page_bounds(PAGE)
        self.assertEqual({t[0] for t in ew.plan(b, "dem14")}, {14})
        self.assertEqual({t[0] for t in ew.plan(b, "imgwide")}, {13, 14, 15, 16})
        self.assertEqual(len(ew.plan(b, "dem14")), len(set(ew.plan(b, "dem14"))))

    def test_patch_is_idempotent(self):
        once, n1 = ew.patch_page(PAGE, "dem14")
        once, n2 = ew.patch_page(once, "imgwide")
        self.assertEqual((n1, n2), (1, 2))
        self.assertEqual(once.count("maxzoom: 14, bounds: WIDE, tiles: [base + 'dem/"), 2)
        self.assertNotIn("bounds: MID", once)
        for step in ew.STEPS:
            self.assertEqual(ew.patch_page(once, step), (once, 0))

    def test_patch_refuses_an_unknown_page(self):
        with self.assertRaises(SystemExit):
            ew.patch_page("const WIDE = [];", "imgwide")

    def test_fetch_uses_cache_and_rejects_non_images(self):
        import tempfile
        with tempfile.TemporaryDirectory() as d:
            cache = Path(d)
            bad = mock.Mock(status_code=200, content=b"<html>" + b"x" * 300)
            with mock.patch.object(ew, "http_get", return_value=bad):
                self.assertIsNone(ew.fetch("img", (16, 1, 2), cache))
            good = mock.Mock(status_code=200, content=b"\xff\xd8" + b"x" * 300)
            with mock.patch.object(ew, "http_get", return_value=good) as g:
                p = ew.fetch("img", (16, 1, 2), cache)
                ew.fetch("img", (16, 1, 2), cache)
            self.assertEqual(g.call_count, 1)
            self.assertEqual(p.read_bytes(), good.content)

    def test_old_rag_is_enriched(self):
        html = (ew.WALKS / "old_rag" / "index.html").read_text(encoding="utf-8")
        for step in ew.STEPS:
            self.assertEqual(ew.patch_page(html, step)[1], 0, step)


class TotalCap(unittest.TestCase):
    def test_walks_total_cap(self):
        import build_walk as bw
        self.assertTrue(bw.total_walks_check(bw.load_manifest()["total_budget_mb"])[0])
        self.assertFalse(bw.total_walks_check(1)[0])


if __name__ == "__main__":
    unittest.main()
