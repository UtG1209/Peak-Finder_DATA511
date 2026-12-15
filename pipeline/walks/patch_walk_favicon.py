#!/usr/bin/env python3
"""Text-only patch that gives the walk pages the app's favicon (added 2026-12-14: the walk tabs showed a blank icon).
Safe on finished walks: no tile step is run.

A walk is served at <site>/walks/<id>/index.html and the app's icon at <site>/favicon.svg, so the link is ../../favicon.svg.
It inserts one marked block before the first </head>, else right after </title>, else at the start, in walks/*/index.html (every
walk in walks/manifest.json) and in the trail-kit template, so new walks get it too. Running it again replaces the block
(idempotent).

    python3 pipeline/walks/patch_walk_favicon.py            # patch every walk and the template
    python3 pipeline/walks/patch_walk_favicon.py --check    # exit 1 if any page lacks the current block
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WALKS = ROOT / "walks"
TEMPLATE = ROOT / "pipeline" / "trail_kit" / "template" / "template.html"

START, END = "<!-- walk favicon -->", "<!-- /walk favicon -->"

BLOCK = f'{START}\n<link rel="icon" type="image/svg+xml" href="../../favicon.svg" id="walkFavicon">\n{END}\n'
_BLOCK_RE = re.compile(re.escape(START) + r".*?" + re.escape(END) + r"\n", re.S)


def remove_fix(html: str) -> str:
    return _BLOCK_RE.sub("", html)


def apply_fix(html: str) -> str:
    if _BLOCK_RE.search(html):
        return _BLOCK_RE.sub(lambda _: BLOCK, html, count=1)
    # the three oldest walks open with their own <head>...</head><body> before the <title>, and browsers read icons only in the head
    i = html.find("</head>")
    if i >= 0:
        return html[:i] + BLOCK + html[i:]
    i = html.find("</title>")
    if i < 0:  # browsers move a stray <link> into the head
        return BLOCK + html
    i += len("</title>")
    return html[:i] + BLOCK + html[i:]


def targets() -> list[Path]:
    manifest = json.loads((WALKS / "manifest.json").read_text(encoding="utf-8"))
    return [WALKS / wid / "index.html" for wid in manifest["walks"]] + [TEMPLATE]


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--check", action="store_true", help="do not write; exit 1 if a page lacks the current block")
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
