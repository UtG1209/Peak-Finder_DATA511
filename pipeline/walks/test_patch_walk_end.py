"""Tests for patch_walk_end.py. Standard library only:  python3 -m unittest discover -s pipeline/walks -v"""
import json
import unittest

import build_walk as bw
import patch_walk_clouds as pwc
import patch_walk_credits as pcr
import patch_walk_end as pwe
import patch_walk_text as pwt
from test_build_walk import HTML, points


class WalkEndCentred(unittest.TestCase):
    def page(self):
        return HTML % json.dumps(points())

    def test_every_real_walk_and_the_template_have_the_block(self):
        for p in pwe.targets():
            html = p.read_text(encoding="utf-8")
            self.assertEqual(html.count('id="walkEndCentred"'), 1, p)
            self.assertEqual(pwe.apply_fix(html), html, f"{p} is stale: run patch_walk_end.py")
            # the block relies on the page's own track, cards and elevation strip (the template gets its cards at build time)
            for needle in ('id="track"', "querySelectorAll('.step')", 'id="profile"'):
                self.assertIn(needle, html, f"{p} has no {needle}")

    def test_the_block_moves_only_the_last_card(self):
        self.assertIn("steps[steps.length-1]", pwe.JS)
        self.assertIn("last.style.top", pwe.JS)
        self.assertEqual(pwe.JS.count(".style.top"), 1)

    def test_verify_flags_a_page_without_the_block(self):
        html = pcr.apply_fix(pwc.apply_fix(pwt.apply_fix(self.page())))
        self.assertIn("end centred", bw.missing_walk_navigation(html))
        self.assertNotIn("end centred", bw.missing_walk_navigation(pwe.apply_fix(html)))

    def test_patch_is_idempotent_and_changes_only_text(self):
        html = self.page()
        once = pwe.apply_fix(html)
        self.assertEqual(pwe.apply_fix(once), once)
        self.assertEqual(once.count('id="walkEndCentred"'), 1)
        self.assertEqual(pwe.remove_fix(once), html)


if __name__ == "__main__":
    unittest.main()
