#!/usr/bin/env python3
"""Text-only patch: the walk pages' orange accent (--sand, #F08A4B) becomes the app's green (decided 2026-12-09).
The app's dark-theme green (#6fb394) is used everywhere on a walk page (labels, season button, profile, route line, hiker dot) so the
route stays visible on tan terrain. Runs on walks/*/index.html and the kit template; running it again changes nothing.

    python3 pipeline/walks/patch_walk_accent.py          # patch every walk and the template
    python3 pipeline/walks/patch_walk_accent.py --check  # exit 1 if any page still has the old orange
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PAGES = sorted((ROOT / "walks").glob("*/index.html")) + [ROOT / "pipeline" / "trail_kit" / "template" / "template.html"]
NEW = "#6fb394"
SUBS = [(re.compile("#F08A4B", re.I), NEW), (re.compile(r"rgba\(240, ?138, ?75,"), "rgba(111,179,148,")]

def patch(text: str) -> str:
    for rx, new in SUBS:
        text = rx.sub(new, text)
    return text

if __name__ == "__main__":
    stale = [p for p in PAGES if patch(p.read_text()) != p.read_text()]
    if "--check" in sys.argv:
        print("\n".join(str(p) for p in stale) or "all pages use the green accent")
        sys.exit(1 if stale else 0)
    for p in stale:
        p.write_text(patch(p.read_text()))
    print(f"patched {len(stale)} of {len(PAGES)} files")
