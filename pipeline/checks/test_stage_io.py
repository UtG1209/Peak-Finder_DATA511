"""ghcn.py, epa_aqi.py and nps_visits.py merge into their output when ids are given (stage_io)."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import stage_io  # noqa: E402


def test_parse_reads_hikes_path_and_ids(tmp_path):
    default = tmp_path / "hikes.json"
    assert stage_io.parse([], default) == (default, [])
    assert stage_io.parse(["--hikes", "x.json", "a", "b"], default) == (Path("x.json"), ["a", "b"])
    assert stage_io.parse(["a", "--hikes", "x.json"], default) == (Path("x.json"), ["a"])


def test_ids_merge_into_the_existing_output(tmp_path):
    out = tmp_path / "weather.json"
    out.write_text(json.dumps({"source": "old", "hikes": {"a": 1, "b": 2}}), encoding="utf-8")
    stage_io.write_merged(out, {"source": "new", "hikes": {"b": 20, "c": 3}}, "hikes", ["b", "c"])
    assert json.loads(out.read_text(encoding="utf-8")) == {"source": "new", "hikes": {"a": 1, "b": 20, "c": 3}}


def test_a_full_run_replaces_the_output(tmp_path):
    out = tmp_path / "crowds.json"
    out.write_text(json.dumps({"parks": {"OLD": 1}}), encoding="utf-8")
    stage_io.write_merged(out, {"parks": {"NEW": 2}}, "parks", [])
    assert json.loads(out.read_text(encoding="utf-8")) == {"parks": {"NEW": 2}}
