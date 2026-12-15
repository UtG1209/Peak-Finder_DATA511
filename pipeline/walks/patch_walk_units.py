#!/usr/bin/env python3
"""Text-only patch that makes the walk pages use the app's units (added 2026-12-14: walks showed km and metres while the
app shows miles and feet). Safe on finished walks: no tile step is run.

The page reads ?units= from its URL, as the hike page's link passes it: miles and feet by default, as in the app, and km
and metres with units=metric. It changes the distance counter, the strip's end labels and the elevation readouts; the
other unit stays as the small second line. The stop texts already speak in feet and miles.

It swaps a few exact strings that every kit page shares, in walks/*/index.html (every walk in walks/manifest.json) and
in the trail-kit template, so new walks get it too. Running it again changes nothing (idempotent).

    python3 pipeline/walks/patch_walk_units.py            # patch every walk and the template
    python3 pipeline/walks/patch_walk_units.py --check    # exit 1 if any page still has the metric-only text
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WALKS = ROOT / "walks"
TEMPLATE = ROOT / "pipeline" / "trail_kit" / "template" / "template.html"

UNIT_SPAN = '<span class="distUnit">km</span>'

UNITS_SETUP = (
    "const WALK_UNITS = new URLSearchParams(location.search).get('units') === 'metric' ? 'metric' : 'us';\n"
    "const DIST_UNIT = WALK_UNITS === 'metric' ? 'km' : 'mi';\n"
    "const fmt1 = n => (WALK_UNITS === 'metric' ? n / 1000 : n / 1609.344).toFixed(1);\n"
    "const fmtElev = m => WALK_UNITS === 'metric' ? Math.round(m).toLocaleString('en-US') + ' m' : ft(m) + ' ft';\n"
    "const fmtElevOther = m => WALK_UNITS === 'metric' ? ft(m) + ' ft' : Math.round(m).toLocaleString('en-US') + ' m';\n"
    "document.querySelectorAll('.distUnit').forEach(el => { el.textContent = DIST_UNIT; });"
)

# (metric-only text from the kit, units-aware text); each old text occurs once in a kit page
REPLACEMENTS = [
    ('id="hudDist">0.0 km</div><div class="s">of <span id="hudTotal"></span> km</div>',
     f'id="hudDist">0.0 {UNIT_SPAN}</div><div class="s">of <span id="hudTotal"></span> {UNIT_SPAN}</div>'),
    (" · 0 km</span>", f" · 0 {UNIT_SPAN}</span>"),
    ('<span id="profEnd"></span> km</span>', f'<span id="profEnd"></span> {UNIT_SPAN}</span>'),
    ("const fmt1 = n => (n / 1000).toFixed(1);", UNITS_SETUP),
    ("el.textContent = Math.round(e).toLocaleString('en-US') + ' m (' + ft(e) + ' ft)';",
     "el.textContent = fmtElev(e) + ' (' + fmtElevOther(e) + ')';"),
    ("el.textContent = Math.round(gain).toLocaleString('en-US') + ' m (' + ft(gain) + ' ft)';",
     "el.textContent = fmtElev(gain) + ' (' + fmtElevOther(gain) + ')';"),
    ("document.getElementById('hudDist').textContent = fmt1(current) + ' km';",
     "document.getElementById('hudDist').textContent = fmt1(current) + ' ' + DIST_UNIT;"),
    ("document.getElementById('hudElev').textContent = Math.round(e).toLocaleString('en-US') + ' m';",
     "document.getElementById('hudElev').textContent = fmtElev(e);"),
    ("document.getElementById('hudFt').textContent = ft(e) + ' ft';",
     "document.getElementById('hudFt').textContent = fmtElevOther(e);"),
]

# build_walk.py --verify-all fails a page that still has this line
METRIC_ONLY = REPLACEMENTS[3][0]


def apply_fix(html: str) -> str:
    for old, new in REPLACEMENTS:
        if html.count(old) > 1:
            raise ValueError(f"text occurs more than once, patch by hand: {old}")
        html = html.replace(old, new)
    return html


def remove_fix(html: str) -> str:
    for old, new in reversed(REPLACEMENTS):
        html = html.replace(new, old, 1)
    return html


def targets() -> list[Path]:
    manifest = json.loads((WALKS / "manifest.json").read_text(encoding="utf-8"))
    return [WALKS / wid / "index.html" for wid in manifest["walks"]] + [TEMPLATE]


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--check", action="store_true", help="do not write; exit 1 if a page still has the metric-only text")
    a = ap.parse_args()
    stale = 0
    for p in targets():
        html = p.read_text(encoding="utf-8")
        new = apply_fix(html)
        if new == html:
            print(f"[ok]      {p.relative_to(ROOT)}")
        elif a.check:
            print(f"[STALE]   {p.relative_to(ROOT)}")
            stale += 1
        else:
            p.write_text(new, encoding="utf-8", newline="\n")  # Windows would otherwise turn every line ending into CRLF
            print(f"[patched] {p.relative_to(ROOT)}")
    return 1 if stale else 0


if __name__ == "__main__":
    sys.exit(main())
