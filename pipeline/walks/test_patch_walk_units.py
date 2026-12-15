"""Tests for patch_walk_units.py. Standard library only:  python3 -m unittest discover -s pipeline/walks -v"""
import unittest

import build_walk as bw
import patch_walk_units as pwu

KIT_PAGE = "\n".join(old for old, _ in pwu.REPLACEMENTS)


class WalkUnits(unittest.TestCase):
    def test_every_real_walk_and_the_template_are_patched(self):
        for p in pwu.targets():
            html = p.read_text(encoding="utf-8")
            self.assertIn("const WALK_UNITS", html, p)
            self.assertEqual(pwu.apply_fix(html), html, f"{p} is stale: run patch_walk_units.py")
            self.assertLess(html.index('class="distUnit"'), html.index("const WALK_UNITS"), f"{p}: the unit spans must exist before the script fills them")

    def test_us_units_by_default_and_metric_on_request(self):
        self.assertIn("get('units') === 'metric' ? 'metric' : 'us'", pwu.UNITS_SETUP)
        self.assertIn("WALK_UNITS === 'metric' ? 'km' : 'mi'", pwu.UNITS_SETUP)

    def test_no_metric_only_text_is_left(self):
        html = pwu.apply_fix(KIT_PAGE)
        for old, _ in pwu.REPLACEMENTS:
            self.assertNotIn(old, html)

    def test_verify_flags_a_page_with_the_metric_only_text(self):
        self.assertIn("US units", bw.missing_walk_navigation(KIT_PAGE))
        self.assertNotIn("US units", bw.missing_walk_navigation(pwu.apply_fix(KIT_PAGE)))

    def test_patch_is_idempotent_and_reversible(self):
        once = pwu.apply_fix(KIT_PAGE)
        self.assertEqual(pwu.apply_fix(once), once)
        self.assertEqual(pwu.remove_fix(once), KIT_PAGE)

    def test_a_repeated_text_is_refused(self):
        with self.assertRaises(ValueError):
            pwu.apply_fix(KIT_PAGE + "\n" + pwu.REPLACEMENTS[0][0])


if __name__ == "__main__":
    unittest.main()
