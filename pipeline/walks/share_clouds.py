#!/usr/bin/env python3
"""Point a finished walk at the shared clouds and delete its own identical copy (Plan 3 task 6).

The three cloud images are the same in every walk: one copy lives in walks/_shared/clouds/. The three legacy walks
(angels_landing, grand_canyon, north_cascades) still shipped their own 776 KB copy each. This is a text-only change:
no tile step is run. It only deletes a local copy that is byte-identical to the shared one, and never touches a page
it cannot fully redirect.

    python3 pipeline/walks/share_clouds.py        # every walk in walks/manifest.json
"""
from __future__ import annotations

import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WALKS = ROOT / "walks"
CLOUDS = ("cumulus.webp", "mass.webp", "wisps.webp")


def redirect(html: str) -> tuple[str, int]:
    """Point every reference to clouds/ at ../_shared/clouds/. Returns (html, number of replacements)."""
    n = 0
    for c in CLOUDS:  # CSS: url(clouds/mass.webp)
        n += html.count(f"url(clouds/{c})")
        html = html.replace(f"url(clouds/{c})", f"url(../_shared/clouds/{c})")
    n += html.count("'clouds/' + ")  # the preloader: im.src = 'clouds/' + n + '.webp'
    html = html.replace("'clouds/' + ", "'../_shared/clouds/' + ")
    stray = re.findall(r"(?<!_shared/)clouds/", html)
    if stray:
        raise SystemExit(f"FAIL: {len(stray)} reference(s) to clouds/ in a form this script does not know; the page would 404")
    return html, n


def share(walk: Path, shared: Path) -> bool:
    """Returns True if it changed anything. Refuses (SystemExit) to delete a copy that differs from the shared one."""
    local = walk / "clouds"
    html_path = walk / "index.html"
    html = html_path.read_text(encoding="utf-8")
    new, n = redirect(html)
    if local.exists():
        for f in sorted(local.iterdir()):
            twin = shared / "clouds" / f.name
            if not twin.exists() or twin.read_bytes() != f.read_bytes():
                raise SystemExit(f"FAIL: {f} differs from the shared copy; not deleting it")
    if n == 0 and not local.exists():
        return False
    html_path.write_text(new, encoding="utf-8")
    shutil.rmtree(local, ignore_errors=True)
    return True


def main() -> int:
    walks = json.loads((WALKS / "manifest.json").read_text(encoding="utf-8"))["walks"]
    for wid in walks:
        print(f"[{'shared' if share(WALKS / wid, WALKS / '_shared') else 'ok    '}] {wid}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
