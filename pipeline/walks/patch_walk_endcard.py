#!/usr/bin/env python3
"""Keep the last story card on screen at the end of a walk (text patch, no tile step).

The cards are placed at `0.18 vh + H * at`. For the last card (at 0.99) on a long track, 1% of the track is more than a screen,
so at the end of the scroll the card sits above the top of the viewport and only its lower half shows. This keeps the last card
(at > 0.95) a fixed 5% of the screen height from the end instead. Other cards are unchanged. Safe to run twice.
Usage: python3 pipeline/walks/patch_walk_endcard.py [--check]
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OLD = "s.style.top = (innerHeight * 0.18 + H * (+s.dataset.at)) + 'px';"
NEW = ("{ const at = +s.dataset.at, off = at > 0.95 ? Math.min((1 - at) * H, 0.05 * innerHeight) : (1 - at) * H; "
       "s.style.top = (innerHeight * 0.18 + H - off) + 'px'; }")  # last card stays fully on screen


def main() -> int:
    check = "--check" in sys.argv
    files = sorted(ROOT.glob("walks/*/index.html")) + [ROOT / "pipeline/trail_kit/template/template.html"]
    bad = 0
    for f in files:
        s = f.read_text(encoding="utf-8")
        if NEW in s:
            continue
        if OLD not in s:
            print(f"SKIP (no placement line): {f.relative_to(ROOT)}")
            bad += 1
            continue
        if check:
            print(f"NEEDS PATCH: {f.relative_to(ROOT)}")
            bad += 1
            continue
        f.write_text(s.replace(OLD, NEW), encoding="utf-8")
        print(f"patched {f.relative_to(ROOT)}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
