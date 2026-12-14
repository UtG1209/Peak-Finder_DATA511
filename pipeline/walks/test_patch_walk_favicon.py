"""Tests for patch_walk_favicon.py. Standard library only:  python3 -m unittest discover -s pipeline/walks -v"""
import json
import unittest

import build_walk as bw
import patch_walk_favicon as pfv
from test_build_walk import HTML, points


class WalkFavicon(unittest.TestCase):
    def page(self):
        return HTML % json.dumps(points())

    def test_every_real_walk_and_the_template_have_the_block(self):
        for p in pfv.targets():
            html = p.read_text(encoding="utf-8")
            self.assertEqual(html.count('id="walkFavicon"'), 1, p)
            self.assertEqual(pfv.apply_fix(html), html, f"{p} is stale: run patch_walk_favicon.py")

    def test_the_link_points_at_the_site_root_icon(self):
        self.assertIn('href="../../favicon.svg"', pfv.BLOCK)

    def test_the_block_goes_right_after_the_title(self):
        html = pfv.apply_fix("<title>Walk</title>\n<style></style>")
        self.assertTrue(html.startswith("<title>Walk</title>" + pfv.BLOCK + "\n<style>"))

    def test_the_block_stays_in_the_head_when_the_page_opens_its_body_before_the_title(self):
        html = pfv.apply_fix("<head><style></style></head><body>\n<title>Walk</title>")
        self.assertTrue(html.startswith("<head><style></style>" + pfv.BLOCK + "</head><body>"))

    def test_verify_flags_a_page_without_the_block(self):
        html = self.page()
        self.assertIn("favicon", bw.missing_walk_navigation(html))
        self.assertNotIn("favicon", bw.missing_walk_navigation(pfv.apply_fix(html)))

    def test_patch_is_idempotent_and_changes_only_text(self):
        for html in (self.page(), "<title>Walk</title>\n<body>", "<head></head><body><title>Walk</title>"):
            once = pfv.apply_fix(html)
            self.assertEqual(pfv.apply_fix(once), once)
            self.assertEqual(once.count('id="walkFavicon"'), 1)
            self.assertEqual(pfv.remove_fix(once), html)


if __name__ == "__main__":
    unittest.main()
