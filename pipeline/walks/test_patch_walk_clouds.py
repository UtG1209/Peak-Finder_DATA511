"""Tests for patch_walk_clouds.py. Standard library only:  python3 -m unittest discover -s pipeline/walks -v"""
import json
import unittest

import build_walk as bw
import patch_walk_clouds as pwc
import patch_walk_text as pwt
from test_build_walk import HTML, points


class WalkNoClouds(unittest.TestCase):
    def page(self):
        return HTML % json.dumps(points())

    def test_every_real_walk_and_the_template_have_the_block(self):
        m = bw.load_manifest()
        self.assertGreaterEqual(len(m["walks"]), 21)
        for p in pwc.targets():
            html = p.read_text(encoding="utf-8")
            self.assertEqual(html.count('id="walkNoClouds"'), 1, p)
            self.assertEqual(pwc.apply_fix(html), html, f"{p} is stale: run patch_walk_clouds.py")

    def test_the_block_hides_both_cloud_scenes_and_skips_the_wait(self):
        self.assertIn("#cloudIntro,#backTransition{display:none!important}", pwc.BLOCK)
        # the click is taken in the capture phase, ahead of the page's own handler that waits 2.2 s
        self.assertIn("stopImmediatePropagation", pwc.JS)
        self.assertIn("},true);", pwc.JS)
        self.assertNotIn("setTimeout", pwc.JS)

    def test_verify_flags_a_page_without_the_block(self):
        html = pwt.apply_fix(self.page())
        self.assertIn("clouds off", bw.missing_walk_navigation(html))
        self.assertNotIn("clouds off", bw.missing_walk_navigation(pwc.apply_fix(html)))

    def test_patch_is_idempotent_and_changes_only_text(self):
        html = self.page()
        once = pwc.apply_fix(html)
        self.assertEqual(pwc.apply_fix(once), once)
        self.assertEqual(once.count('id="walkNoClouds"'), 1)
        self.assertEqual(pwc.remove_fix(once), html)

    def test_patch_works_on_a_page_with_no_closing_body_tag(self):
        html = "<html><body><script>var a = 1;</script>\n"
        once = pwc.apply_fix(html)
        self.assertTrue(once.startswith(html))
        self.assertEqual(pwc.apply_fix(once), once)
        self.assertEqual(pwc.remove_fix(once), html)

    def test_patch_replaces_an_older_version_of_itself_in_place(self):
        once = pwc.apply_fix(self.page())
        old = once.replace("display:none!important", "display:block")
        self.assertEqual(pwc.apply_fix(old), once)

    def test_the_two_patch_scripts_do_not_move_each_others_blocks(self):
        for first, second in ((pwt, pwc), (pwc, pwt)):
            both = second.apply_fix(first.apply_fix(self.page()))
            self.assertEqual(pwt.apply_fix(both), both)
            self.assertEqual(pwc.apply_fix(both), both)
        no_body = pwc.apply_fix(pwt.apply_fix("<script>var a = 1;</script>\n"))
        self.assertEqual(pwt.apply_fix(no_body), no_body)


if __name__ == "__main__":
    unittest.main()
