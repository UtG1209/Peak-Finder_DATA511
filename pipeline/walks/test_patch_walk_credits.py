"""Tests for patch_walk_credits.py. Standard library only:  python3 -m unittest discover -s pipeline/walks -v"""
import json
import unittest

import build_walk as bw
import patch_walk_clouds as pwc
import patch_walk_credits as pcr
import patch_walk_text as pwt
from test_build_walk import HTML, points


class WalkNoCredits(unittest.TestCase):
    def page(self):
        return HTML % json.dumps(points())

    def test_every_real_walk_and_the_template_have_the_block(self):
        for p in pcr.targets():
            html = p.read_text(encoding="utf-8")
            self.assertEqual(html.count('id="walkNoCredits"'), 1, p)
            self.assertEqual(pcr.apply_fix(html), html, f"{p} is stale: run patch_walk_credits.py")

    def test_the_block_hides_the_sources_strip_and_the_photo_credits(self):
        self.assertIn("#credits,.step .credit{display:none!important}", pcr.BLOCK)

    def test_the_credit_text_stays_in_the_page(self):
        html = pcr.apply_fix(self.page())
        self.assertEqual(bw.missing_credits(html), bw.missing_credits(self.page()))

    def test_verify_flags_a_page_without_the_block(self):
        html = pwc.apply_fix(pwt.apply_fix(self.page()))
        self.assertIn("credits hidden", bw.missing_walk_navigation(html))
        self.assertNotIn("credits hidden", bw.missing_walk_navigation(pcr.apply_fix(html)))

    def test_patch_is_idempotent_and_changes_only_text(self):
        html = self.page()
        once = pcr.apply_fix(html)
        self.assertEqual(pcr.apply_fix(once), once)
        self.assertEqual(once.count('id="walkNoCredits"'), 1)
        self.assertEqual(pcr.remove_fix(once), html)


if __name__ == "__main__":
    unittest.main()
