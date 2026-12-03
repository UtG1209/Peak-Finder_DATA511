"""Tests for the pure parts of make_clip.py. The browser and ffmpeg steps are manual (docs/WALK_CLIPS.md).
Standard library only:  python3 -m unittest discover -s pipeline/walks -v"""
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import make_clip as mc


class Lookup(unittest.TestCase):
    def test_hike_id_maps_to_walk_folder_through_manifest(self):
        manifest = json.loads((mc.WALKS / "manifest.json").read_text())
        for folder, entry in manifest["walks"].items():
            self.assertEqual(mc.walk_dir_for(entry["hike_id"]), mc.WALKS / folder)

    def test_hike_without_a_walk_is_refused(self):
        # every hike has a walk since PR #25, so the "no walk" case is an id that is not in the manifest
        manifest = json.loads((mc.WALKS / "manifest.json").read_text())
        known = {w["hike_id"] for w in manifest["walks"].values()}
        for hike_id in ("no-such-hike", "not-a-hike-either"):
            self.assertNotIn(hike_id, known)
            with self.subTest(hike_id), self.assertRaises(SystemExit):
                mc.walk_dir_for(hike_id)

    def test_output_names(self):
        p = mc.output_paths(Path("/x"), "half-dome")
        self.assertEqual(p, {"webm": Path("/x/half-dome.webm"), "mp4": Path("/x/half-dome.mp4"), "jpg": Path("/x/half-dome.jpg")})

    def test_port_4173_is_refused(self):
        with self.assertRaises(SystemExit):
            mc.free_port(4173)
        self.assertNotIn(mc.free_port(None), mc.FORBIDDEN_PORTS)


class Encode(unittest.TestCase):
    def test_size_limit_failure_deletes_file_and_exits(self):
        def fake_ffmpeg(*args):
            Path(args[-1]).write_bytes(b"x" * 2000)  # always over the 1000-byte limit
        with tempfile.TemporaryDirectory() as t, mock.patch.object(mc, "ffmpeg", fake_ffmpeg):
            out = Path(t) / "a.webm"
            with self.assertRaises(SystemExit):
                mc.encode(Path(t), out, "webm", 1000)
            self.assertFalse(out.exists())

    def test_size_limit_steps_crf_up_until_it_fits(self):
        crfs = []
        def fake_ffmpeg(*args):
            crf = int(args[args.index("-crf") + 1])
            crfs.append(crf)
            Path(args[-1]).write_bytes(b"x" * (900 if crf >= 40 else 2000))
        with tempfile.TemporaryDirectory() as t, mock.patch.object(mc, "ffmpeg", fake_ffmpeg):
            self.assertEqual(mc.encode(Path(t), Path(t) / "a.webm", "webm", 1000), 900)
        self.assertEqual(crfs, [36, 40])


class Loop(unittest.TestCase):
    def test_loop_closes(self):
        for seconds, xfade in [(8, 1), (6, 0.75), (10, 1)]:
            with self.subTest(seconds=seconds, xfade=xfade):
                n_out, n_fade = round(seconds * mc.FPS), round(xfade * mc.FPS)
                plan = mc.loop_plan(n_out, n_fade)
                self.assertEqual(len(plan), n_out)
                self.assertTrue(all(s == ("copy", k) for k, s in enumerate(plan) if k >= n_fade))
                blends = [s for s in plan if s[0] == "blend"]
                self.assertEqual(len(blends), n_fade)
                weights = [s[3] for s in blends]
                self.assertEqual(weights, sorted(weights))
                self.assertTrue(0 < weights[0] < 0.1 and 0.9 < weights[-1] < 1)
                # after the last frame (rendered n_out - 1) the loop restarts on a frame that is almost rendered n_out
                # (first blend, weight on the true start near 0), so the move is continuous across the seam
                self.assertEqual(blends[0][1], n_out)
                self.assertLess(blends[0][3], 0.05)
                # and the blend ends on the true start frame, which continues into frame n_fade
                self.assertEqual(blends[-1][2], n_fade - 1)


class Stretch(unittest.TestCase):
    def test_pick_stretch_prefers_the_climb_and_respects_from_m(self):
        profile = [[d, 1000.0 if d < 1000 else 1000.0 + (d - 1000) * 0.3] for d in range(0, 2001, 10)]
        self.assertGreaterEqual(mc.pick_stretch(profile, 500, None), 1000)
        self.assertEqual(mc.pick_stretch(profile, 500, 200), 200)
        self.assertEqual(mc.pick_stretch(profile, 500, 5000), 1500)  # clamped so the stretch fits
        self.assertEqual(mc.pick_stretch(profile, 5000, None), 0.0)  # stretch covers the whole walk

    def test_heading_smoothing_handles_north_wraparound(self):
        out = mc.smooth_headings([358, 359, 0, 1, 2], window=2)
        self.assertTrue(all(b > 350 or b < 10 for b in out), out)


class Index(unittest.TestCase):
    def test_build_index_lists_every_clip_with_byte_sizes(self):
        with tempfile.TemporaryDirectory() as t:
            d = Path(t)
            for name, n in [("a.webm", 10), ("a.mp4", 20), ("a.jpg", 5), ("b.webm", 1), ("b.mp4", 2)]:
                (d / name).write_bytes(b"x" * n)
            (d / "notes.txt").write_text("ignored")
            self.assertEqual(mc.build_index(d), {"a": {"webm": 10, "mp4": 20}, "b": {"webm": 1, "mp4": 2}})

    def test_build_index_skips_a_clip_that_is_missing_one_video(self):
        with tempfile.TemporaryDirectory() as t:
            (Path(t) / "a.webm").write_bytes(b"x")
            self.assertEqual(mc.build_index(Path(t)), {})

    def test_write_index_is_sorted_and_stable(self):
        with tempfile.TemporaryDirectory() as t:
            d = Path(t)
            for h in ("zeta", "alpha"):
                (d / f"{h}.webm").write_bytes(b"x")
                (d / f"{h}.mp4").write_bytes(b"xx")
            mc.write_index(d)
            first = (d / "clips.json").read_text()
            self.assertEqual(list(json.loads(first)), ["alpha", "zeta"])
            mc.write_index(d)
            self.assertEqual((d / "clips.json").read_text(), first)


if __name__ == "__main__":
    unittest.main()
