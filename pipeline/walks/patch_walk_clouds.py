#!/usr/bin/env python3
"""Text-only patch that turns off the cloud animations on the walk pages (decided 2026-12-03). Safe on finished walks: no tile step is run.

Every walk page has two cloud scenes:
  1. #cloudIntro: a cloud cover with the trail name on arrival, parted once the terrain has loaded.
  2. #backTransition: "Returning to Peak Finder" clouds when the Back button is pressed, with a 2.2 s wait before leaving.

The block hides both and handles the Back click itself, before the page's own handler, with the same rule for where
to go: the browser's Back when the walk was opened from the app (so the hike page keeps its state), else the button's
link. The pages' own cloud code stays in place, so the patch is undone by removing the block.

It inserts one marked block before </body> (or at the end of a page that has none) in walks/*/index.html (every walk in
walks/manifest.json) and in the trail-kit template, so new walks get it too. Running it again replaces the block (idempotent).

    python3 pipeline/walks/patch_walk_clouds.py            # patch every walk and the template
    python3 pipeline/walks/patch_walk_clouds.py --check    # exit 1 if any page lacks the current block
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

START, END = "<!-- walk no clouds -->", "<!-- /walk no clouds -->"

CSS = "#cloudIntro,#backTransition{display:none!important}"

# A capture listener on window runs before the button's own click listener, so stopping the event here skips the clouds and the wait.
JS = """(function(){
  var button=document.getElementById('backToHike'); if(!button) return;
  addEventListener('click',function(e){
    if(!button.contains(e.target)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var root=new URL('../../',location.href), fromApp=false;
    try{var ref=new URL(document.referrer); fromApp=ref.origin===location.origin&&ref.pathname===root.pathname}catch(_){}
    if(fromApp&&history.length>1) history.back(); else location.assign(button.href);
  },true);
})();"""

BLOCK = f'{START}\n<style id="walkNoClouds">\n{CSS}\n</style>\n<script id="walkNoCloudsJs">\n{JS}\n</script>\n{END}\n'
_BLOCK_RE = re.compile(re.escape(START) + r".*?" + re.escape(END) + r"\n", re.S)


def remove_fix(html: str) -> str:
    return _BLOCK_RE.sub("", html)


def apply_fix(html: str) -> str:
    # an existing block is replaced where it stands, so the walk patch scripts never move each other's blocks around
    if _BLOCK_RE.search(html):
        return _BLOCK_RE.sub(lambda _: BLOCK, html, count=1)
    i = html.rfind("</body>")
    if i < 0:  # the newer walk pages end with their last </script> and have no </body>: append, browsers accept it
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
            p.write_text(new, encoding="utf-8")
            print(f"[patched] {p.relative_to(ROOT)}")
    return 1 if stale else 0


if __name__ == "__main__":
    sys.exit(main())
