"""Tests for share_clouds.py (Plan 3 task 6). Standard library only:  python3 -m unittest discover -s pipeline/walks -v"""
import json
import re
import tempfile
import unittest
from pathlib import Path

import build_walk as bw
import share_clouds as sc

PAGE = ("<style>#backFar{background-image:url(clouds/wisps.webp)}#backMid{background-image:url(clouds/cumulus.webp)}"
        "#backNear{background-image:url(clouds/mass.webp)}</style><script>const im = new Image(); im.src = 'clouds/' + n + '.webp';</script>")


class Redirect(unittest.TestCase):
    def test_both_forms_are_redirected(self):
        out, n = sc.redirect(PAGE)
        self.assertEqual(n, 4)
        self.assertEqual(out.count("url(../_shared/clouds/"), 3)
        self.assertIn("'../_shared/clouds/' + n", out)
        self.assertIsNone(re.search(r"(?<!_shared/)clouds/", out))

    def test_idempotent(self):
        once, _ = sc.redirect(PAGE)
        twice, n = sc.redirect(once)
        self.assertEqual(twice, once)
        self.assertEqual(n, 0)

    def test_a_form_it_does_not_know_is_an_error(self):
        with self.assertRaises(SystemExit):
            sc.redirect(PAGE + "<i style=\"x:url('clouds/other.webp')\">")


class Share(unittest.TestCase):
    def setup(self, t, local_same=True):
        shared, walk = Path(t) / "_shared" / "clouds", Path(t) / "w"
        shared.mkdir(parents=True)
        (walk / "clouds").mkdir(parents=True)
        for c in sc.CLOUDS:
            (shared / c).write_bytes(b"cloud-" + c.encode())
            (walk / "clouds" / c).write_bytes(b"cloud-" + c.encode() if local_same else b"different")
        (walk / "index.html").write_text(PAGE, encoding="utf-8")
        return walk, Path(t) / "_shared"

    def test_identical_copy_is_replaced_by_the_shared_one(self):
        with tempfile.TemporaryDirectory() as t:
            walk, shared = self.setup(t)
            self.assertTrue(sc.share(walk, shared))
            self.assertFalse((walk / "clouds").exists())
            self.assertIn("../_shared/clouds/wisps.webp", (walk / "index.html").read_text())
            self.assertFalse(sc.share(walk, shared))  # nothing left to do

    def test_a_different_copy_is_never_deleted(self):
        with tempfile.TemporaryDirectory() as t:
            walk, shared = self.setup(t, local_same=False)
            with self.assertRaises(SystemExit):
                sc.share(walk, shared)
            self.assertTrue((walk / "clouds" / "mass.webp").exists())
            self.assertEqual((walk / "index.html").read_text(), PAGE)  # page untouched too


class RealWalks(unittest.TestCase):
    def test_no_walk_ships_its_own_clouds_and_every_page_uses_the_shared_ones(self):
        walks = json.loads((bw.WALKS / "manifest.json").read_text())["walks"]
        self.assertGreaterEqual(len(walks), 21)
        for wid in walks:
            with self.subTest(wid):
                self.assertFalse((bw.WALKS / wid / "clouds").exists(), "duplicate of walks/_shared/clouds")
                html = (bw.WALKS / wid / "index.html").read_text(encoding="utf-8")
                self.assertIsNone(re.search(r"(?<!_shared/)clouds/", html))
        for c in sc.CLOUDS:
            self.assertTrue((bw.WALKS / "_shared" / "clouds" / c).exists(), c)


if __name__ == "__main__":
    unittest.main()
