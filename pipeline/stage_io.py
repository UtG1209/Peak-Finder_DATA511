"""Shared command line and output for ghcn.py, epa_aqi.py and nps_visits.py.

`script.py [--hikes PATH] [id ...]`: with ids, only those are rebuilt and merged into the existing output,
so adding one hike never drops the others.
"""

import json
from pathlib import Path


def parse(argv, default_hikes):
    """(hikes file, ids) from `[--hikes PATH] [id ...]`."""
    args = list(argv)
    path = default_hikes
    if "--hikes" in args:
        at = args.index("--hikes")
        path = Path(args[at + 1])
        del args[at:at + 2]
    return path, args


def write_merged(path, output, key, ids):
    """Write output; when only some ids were rebuilt, keep every other entry already in output[key] on disk."""
    if ids and path.exists():
        kept = json.loads(path.read_text(encoding="utf-8"))[key]
        kept.update(output[key])
        output[key] = kept
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(output, indent=1), encoding="utf-8")
