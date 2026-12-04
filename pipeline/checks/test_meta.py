import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import meta  # noqa: E402

COST_SOURCES_FILE = meta.ROOT / "data" / "processed" / "lane2" / "cost_sources.json"


def built():
    return json.loads(meta.OUT_FILE.read_text(encoding="utf-8"))


def test_the_data_is_marked_real_and_has_the_right_hike_count():
    result = built()
    assert result["fake"] is False
    assert result["hike_count"] == len(json.loads(meta.HIKES_FILE.read_text(encoding="utf-8")))


def test_every_source_has_a_link_and_a_real_date():
    by_name = {source["name"]: source for source in built()["sources"]}
    for name, url, _ in meta.LANE_1_SOURCES + meta.LANE_2_SOURCES + meta.LOOKUP_SOURCES:
        assert by_name[name]["url"] == url
        assert re.fullmatch(r"\d{4}-\d{2}-\d{2}", by_name[name]["as_of"]), name


def test_cost_sources_come_from_the_cost_build():
    assert built()["cost_sources"] == json.loads(COST_SOURCES_FILE.read_text(encoding="utf-8"))


def test_other_published_sources_are_carried_over():
    previous = json.loads(meta.APP_META.read_text(encoding="utf-8"))
    own = {name for name, _, _ in meta.LANE_1_SOURCES + meta.LANE_2_SOURCES + meta.LOOKUP_SOURCES}
    carried = [source for source in previous["sources"] if source["name"] not in own]
    assert [source for source in built()["sources"] if source["name"] not in own] == carried
