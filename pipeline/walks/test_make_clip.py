"""Tests for the pure parts of make_clip.py. The browser and ffmpeg steps are manual (docs/WALK_CLIPS.md)."""
import json
from pathlib import Path

import pytest

import make_clip as mc


def test_hike_id_maps_to_walk_folder_through_manifest():
    manifest = json.loads((mc.WALKS / "manifest.json").read_text())
    for folder, entry in manifest["walks"].items():
        assert mc.walk_dir_for(entry["hike_id"]) == mc.WALKS / folder


def test_hike_without_a_walk_is_refused():
    for hike_id in ("anhinga-trail", "zion-narrows", "no-such-hike"):
        with pytest.raises(SystemExit):
            mc.walk_dir_for(hike_id)


def test_output_names():
    p = mc.output_paths(Path("/x"), "half-dome")
    assert p == {"webm": Path("/x/half-dome.webm"), "mp4": Path("/x/half-dome.mp4"), "jpg": Path("/x/half-dome.jpg")}


def test_port_4173_is_refused():
    with pytest.raises(SystemExit):
        mc.free_port(4173)
    assert mc.free_port(None) not in mc.FORBIDDEN_PORTS


def test_size_limit_failure_deletes_file_and_exits(tmp_path, monkeypatch):
    def fake_ffmpeg(*args):
        Path(args[-1]).write_bytes(b"x" * 2000)  # always over the 1000-byte limit
    monkeypatch.setattr(mc, "ffmpeg", fake_ffmpeg)
    out = tmp_path / "a.webm"
    with pytest.raises(SystemExit):
        mc.encode(tmp_path, out, "webm", 1000)
    assert not out.exists()


def test_size_limit_steps_crf_up_until_it_fits(tmp_path, monkeypatch):
    crfs = []
    def fake_ffmpeg(*args):
        crf = int(args[args.index("-crf") + 1])
        crfs.append(crf)
        Path(args[-1]).write_bytes(b"x" * (900 if crf >= 40 else 2000))
    monkeypatch.setattr(mc, "ffmpeg", fake_ffmpeg)
    assert mc.encode(tmp_path, tmp_path / "a.webm", "webm", 1000) == 900
    assert crfs == [36, 40]


@pytest.mark.parametrize("seconds,xfade", [(8, 1), (6, 0.75), (10, 1)])
def test_loop_closes(seconds, xfade):
    n_out, n_fade = round(seconds * mc.FPS), round(xfade * mc.FPS)
    plan = mc.loop_plan(n_out, n_fade)
    assert len(plan) == n_out
    assert all(s == ("copy", k) for k, s in enumerate(plan) if k >= n_fade)
    blends = [s for s in plan if s[0] == "blend"]
    assert len(blends) == n_fade
    weights = [s[3] for s in blends]
    assert weights == sorted(weights) and 0 < weights[0] < 0.1 and 0.9 < weights[-1] < 1
    # after the last frame (rendered n_out - 1) the loop restarts on a frame that is almost rendered n_out
    # (first blend, weight on the true start near 0), so the move is continuous across the seam
    assert blends[0][1] == n_out and blends[0][3] < 0.05
    # and the blend ends on the true start frame, which continues into frame n_fade
    assert blends[-1][2] == n_fade - 1


def test_pick_stretch_prefers_the_climb_and_respects_from_m():
    flat_then_climb = [[d, 1000.0 if d < 1000 else 1000.0 + (d - 1000) * 0.3] for d in range(0, 2001, 10)]
    assert mc.pick_stretch(flat_then_climb, 500, None) >= 1000
    assert mc.pick_stretch(flat_then_climb, 500, 200) == 200
    assert mc.pick_stretch(flat_then_climb, 500, 5000) == 1500  # clamped so the stretch fits
    assert mc.pick_stretch(flat_then_climb, 5000, None) == 0.0  # stretch covers the whole walk


def test_heading_smoothing_handles_north_wraparound():
    out = mc.smooth_headings([358, 359, 0, 1, 2], window=2)
    assert all(b > 350 or b < 10 for b in out)


def test_build_index_lists_every_clip_with_byte_sizes(tmp_path):
    (tmp_path / "a.webm").write_bytes(b"x" * 10)
    (tmp_path / "a.mp4").write_bytes(b"x" * 20)
    (tmp_path / "a.jpg").write_bytes(b"x" * 5)
    (tmp_path / "b.webm").write_bytes(b"x" * 1)
    (tmp_path / "b.mp4").write_bytes(b"x" * 2)
    (tmp_path / "notes.txt").write_text("ignored")
    assert mc.build_index(tmp_path) == {"a": {"webm": 10, "mp4": 20}, "b": {"webm": 1, "mp4": 2}}


def test_build_index_skips_a_clip_that_is_missing_one_video(tmp_path):
    (tmp_path / "a.webm").write_bytes(b"x")
    assert mc.build_index(tmp_path) == {}


def test_write_index_is_sorted_and_stable(tmp_path):
    for h in ("zeta", "alpha"):
        (tmp_path / f"{h}.webm").write_bytes(b"x")
        (tmp_path / f"{h}.mp4").write_bytes(b"xx")
    mc.write_index(tmp_path)
    first = (tmp_path / "clips.json").read_text()
    assert list(json.loads(first)) == ["alpha", "zeta"]
    mc.write_index(tmp_path)
    assert (tmp_path / "clips.json").read_text() == first
