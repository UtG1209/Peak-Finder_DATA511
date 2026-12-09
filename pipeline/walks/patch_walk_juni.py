#!/usr/bin/env python3
"""Text-only patch that puts Juni, the walking explorer, on a walk page. Safe on finished walks: no tile step is run.

Juni lives in one shared script, walks/_shared/juni/juni.js (with three.js in walks/_shared/juni/three.min.js). A page
needs only two things from this patch:
  1. four one-line hooks in the page's own script, each a no-op when Juni is absent (window.Juni undefined):
     card placement and scroll -> distance (the scroll hold at each stop), and the camera's heading and pitch;
  2. one marked block that loads the two shared scripts (deferred, so they run after the page script).
A page whose hook lines differ from the kit's is reported and left alone. Running it again changes nothing (idempotent);
--remove takes Juni off again.

    python3 pipeline/walks/patch_walk_juni.py mount_washburn          # patch one walk (ids as in walks/manifest.json)
    python3 pipeline/walks/patch_walk_juni.py --all --dry-run         # list what it would change on every walk
    python3 pipeline/walks/patch_walk_juni.py mount_washburn --check  # exit 1 if the page lacks the current hooks or block
    python3 pipeline/walks/patch_walk_juni.py mount_washburn --remove # take Juni off the page
    python3 pipeline/walks/patch_walk_juni.py mount_washburn --preflight  # static facts and warnings (node scripts/juni-rollout-preflight.mjs)

--check also reports the version of the shared script (JUNI_VERSION in juni.js) and fails if the page's hooks or block are
not the current ones, so a walk patched with older hooks is found. Patch scripts are text only: never a tile step.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WALKS = ROOT / "walks"


def shared_version() -> str:
    """JUNI_VERSION in the shared script ('' if it cannot be read)."""
    try:
        m = re.search(r"JUNI_VERSION = '([^']+)'", (WALKS / "_shared" / "juni" / "juni.js").read_text(encoding="utf-8"))
    except OSError:
        return ""
    return m.group(1) if m else ""


START, END = "<!-- walk juni -->", "<!-- /walk juni -->"
_BLOCK_RE = re.compile(re.escape(START) + r".*?" + re.escape(END) + r"\n", re.S)


def block() -> str:
    """The load block; the script's version is in its address, so the browser refetches it and --check sees an old block."""
    return (f'{START}\n<script src="../_shared/juni/three.min.js" defer></script>\n'
            f'<script src="../_shared/juni/juni.js?v={shared_version()}" defer></script>\n{END}\n')


# (name, line as the trail kit writes it, the same line with its hook)
HOOKS = [
    ("card placement", "H * (+s.dataset.at)) + 'px'",
     "H * (window.Juni ? Juni.cardAt(+s.dataset.at) : +s.dataset.at)) + 'px'"),
    ("scroll hold", "target = progress() * TOTAL;",
     "target = window.Juni ? Juni.distAt(progress()) : progress() * TOTAL;"),
    ("camera heading", "const want = headingAt(current), dBear",
     "const want = headingAt(current) + (window.Juni ? Juni.yaw : 0), dBear"),
    ("camera pitch", "map.jumpTo({ center: p, bearing: bear, pitch: PITCH, zoom: ZOOM });",
     "map.jumpTo({ center: p, bearing: bear, pitch: window.Juni ? Juni.pitch(PITCH) : PITCH, zoom: ZOOM });"),
]
# page globals juni.js reads; a page without one of them cannot carry Juni
GLOBALS = ["const PROFILE", "const TOTAL", "function pointAt", "function headingAt", "const elevAt", "function layoutSteps",
           "function onScroll", "let target = 0, current = 0, lastIdx = -1, raf = 0;", "function tick", "id: 'hikerHalo'",
           "class=\"step\"", 'id="stage"', "maplibre-gl@4."]


def problems(html: str) -> list[str]:
    """Why this page cannot take the patch (empty when it can)."""
    out = [f"no {g!r}" for g in GLOBALS if g not in html]
    for name, old, new in HOOKS:
        n_old, n_new = html.count(old), html.count(new)
        if n_old + n_new != 1:
            out.append(f"{name}: expected one kit line, found {n_old} plain and {n_new} hooked")
    return out


def apply_fix(html: str) -> str:
    if problems(html):
        raise ValueError("; ".join(problems(html)))
    for _, old, new in HOOKS:
        html = html.replace(old, new)
    if _BLOCK_RE.search(html):  # an existing block is replaced where it stands
        return _BLOCK_RE.sub(lambda _: block(), html, count=1)
    i = html.rfind("</body>")
    return html + block() if i < 0 else html[:i] + block() + html[i:]


def remove_fix(html: str) -> str:
    for _, old, new in HOOKS:
        html = html.replace(new, old)
    return _BLOCK_RE.sub("", html)


def all_walks() -> list[str]:
    return list(json.loads((WALKS / "manifest.json").read_text(encoding="utf-8"))["walks"])


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("walks", nargs="*", help="walk ids (folders in walks/)")
    ap.add_argument("--all", action="store_true", help="every walk in walks/manifest.json")
    ap.add_argument("--check", action="store_true", help="do not write; exit 1 if a page lacks the current hooks or block")
    ap.add_argument("--dry-run", action="store_true", help="do not write; list what would change")
    ap.add_argument("--remove", action="store_true", help="take Juni off the page")
    ap.add_argument("--preflight", action="store_true", help="print static facts and warnings per walk (runs scripts/juni-rollout-preflight.mjs)")
    a = ap.parse_args()
    ids = all_walks() if a.all else a.walks
    if not ids:
        ap.error("name one or more walks, or --all")
    if a.preflight:
        return subprocess.call(["node", str(ROOT / "scripts" / "juni-rollout-preflight.mjs"), *ids])
    ver = shared_version()
    if a.check:
        print(f"shared script version: {ver or 'NOT FOUND'}")
    bad = 0 if ver or not a.check else 1
    for wid in ids:
        p = WALKS / wid / "index.html"
        if not p.exists():
            print(f"[MISSING] {wid}")
            bad += 1
            continue
        html = p.read_text(encoding="utf-8")
        if not a.remove and problems(html):
            print(f"[DIFFERS] {wid}: " + "; ".join(problems(html)))
            bad += 1
            continue
        new = remove_fix(html) if a.remove else apply_fix(html)
        if new == html:
            print(f"[ok]      {wid}")
        elif a.check:
            print(f"[STALE]   {wid}")
            bad += 1
        elif a.dry_run:
            changed = [name for name, old, _ in HOOKS if (old in html) != (old in new)]
            print(f"[would]   {wid}: " + ", ".join(changed + ([] if block() in html else ["load block"])))
        else:
            p.write_text(new, encoding="utf-8", newline="\n")  # Windows would otherwise turn every line ending into CRLF
            print(f"[{'removed' if a.remove else 'patched'}] {wid}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
