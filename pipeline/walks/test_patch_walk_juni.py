"""Tests for patch_walk_juni.py. Standard library only:  python3 -m unittest discover -s pipeline/walks -v"""
import unittest

import patch_walk_juni as pj


class WalkJuni(unittest.TestCase):
    def page(self, wid):
        return (pj.WALKS / wid / "index.html").read_text(encoding="utf-8")

    def test_every_walk_can_take_the_patch(self):
        for wid in pj.all_walks():
            self.assertEqual(pj.problems(self.page(wid)), [], wid)

    def test_patch_is_idempotent_and_removable(self):
        html = pj.remove_fix(self.page("angels_landing"))
        once = pj.apply_fix(html)
        self.assertEqual(pj.apply_fix(once), once)
        self.assertEqual(once.count(pj.START), 1)
        self.assertEqual(pj.remove_fix(once), html)

    def test_a_page_with_other_lines_is_refused(self):
        html = self.page("angels_landing").replace("target = progress() * TOTAL;", "target = 0;")
        self.assertTrue(pj.problems(html))
        with self.assertRaises(ValueError):
            pj.apply_fix(html)

    def test_mount_washburn_is_patched_and_the_shared_files_exist(self):
        self.assertEqual(pj.apply_fix(self.page("mount_washburn")), self.page("mount_washburn"))
        for f in ("juni.js", "three.min.js", "LICENSE"):
            self.assertTrue((pj.WALKS / "_shared" / "juni" / f).exists(), f)


if __name__ == "__main__":
    unittest.main()
