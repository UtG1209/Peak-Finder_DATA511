import unittest

import patch_walk_camera as pc

PAGE = "".join(old + "\n" for _, old, _ in pc.HOOKS) + "".join(g + "\n" for g in pc.GLOBALS) + "</body>"


class PatchCamera(unittest.TestCase):
    def test_patch_adds_hooks_and_block_and_is_idempotent(self):
        out = pc.apply_fix(PAGE)
        self.assertIn(pc.START, out)
        for _, _, new in pc.HOOKS:
            self.assertIn(new, out)
        self.assertEqual(pc.apply_fix(out), out)

    def test_remove_restores_the_page(self):
        self.assertEqual(pc.remove_fix(pc.apply_fix(PAGE)), PAGE)

    def test_differing_page_is_refused(self):
        with self.assertRaises(ValueError):
            pc.apply_fix("<html></html>")

    def test_every_walk_is_current(self):
        for wid in pc.all_walks():
            html = (pc.WALKS / wid / "index.html").read_text(encoding="utf-8")
            self.assertEqual(pc.apply_fix(html), html, wid)


if __name__ == "__main__":
    unittest.main()
