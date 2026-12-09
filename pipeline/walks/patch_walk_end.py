#!/usr/bin/env python3
"""Text-only patch that ends each walk with its last photo card in the middle of the screen (decided 2026-12-08).
Safe on finished walks: no tile step is run.

The pages place each stop card at its point along the track (data-at), so the last card (at 0.985 to 0.998) has already
slid up and is cut off at the top by the time the scroll ends at the summit. The block moves only the last card so that
at the end of the scroll it sits centred between the top controls (Back, seasons, distance chips) and the elevation
strip: the walk ends, at its last point, with its last photo in the middle and every control still clear.

It inserts one marked block before </body> (or at the end of a page that has none) in walks/*/index.html (every walk in
walks/manifest.json) and in the trail-kit template, so new walks get it too. Running it again replaces the block (idempotent).

    python3 pipeline/walks/patch_walk_end.py            # patch every walk and the template
    python3 pipeline/walks/patch_walk_end.py --check    # exit 1 if any page lacks the current block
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

START, END = "<!-- walk end centred -->", "<!-- /walk end centred -->"

# At the end of the scroll the track's top is at -H, so a card at track offset H + y shows at y on screen.
# The page's own layoutSteps runs on resize too, so this one waits a frame to run after it; the observer
# catches the card changing height (season photo and text swaps, images loading) and the season buttons,
# which only fill in once the map has loaded.
JS = """(function(){
  var track=document.getElementById('track'), steps=document.querySelectorAll('.step');
  if(!track||!steps.length) return;
  var last=steps[steps.length-1], strip=document.getElementById('profile');
  var controls=['brand','backToHike','seasons','hud'].map(function(id){return document.getElementById(id)}).filter(Boolean);
  function controlsBottom(){
    var bottom=0;
    controls.forEach(function(el){
      var r=el.getBoundingClientRect(); if(r.height) bottom=Math.max(bottom,r.bottom);
    });
    return bottom+12;
  }
  function place(){
    var H=track.offsetHeight-innerHeight;
    var top=controlsBottom(), room=(strip?strip.getBoundingClientRect().top:innerHeight)-top;
    last.style.top=(H+top+Math.max(0,(room-last.offsetHeight)/2))+'px';
  }
  addEventListener('resize',function(){requestAnimationFrame(place)});
  if('ResizeObserver' in window){
    var ro=new ResizeObserver(place); ro.observe(last);
    controls.forEach(function(el){ro.observe(el)});
  }
  place();
})();"""

BLOCK = f'{START}\n<script id="walkEndCentred">\n{JS}\n</script>\n{END}\n'
_BLOCK_RE = re.compile(re.escape(START) + r".*?" + re.escape(END) + r"\n", re.S)


def remove_fix(html: str) -> str:
    return _BLOCK_RE.sub("", html)


def apply_fix(html: str) -> str:
    # an existing block is replaced where it stands, so the walk patch scripts never move each other's blocks around
    if _BLOCK_RE.search(html):
        return _BLOCK_RE.sub(lambda _: BLOCK, html, count=1)
    i = html.rfind("</body>")
    if i < 0:  # the newer walk pages have no </body>: append, browsers accept it
        return html + BLOCK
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
