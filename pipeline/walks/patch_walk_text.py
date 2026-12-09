#!/usr/bin/env python3
"""Text-only layout fix for the walk pages (Plan 3 task 4). Safe on finished walks: no tile step is run.

Fixes four things seen on every walk page:
  1. "Back toHalf Dome": #backToHike is inline-flex, so the text and the name <span> are separate flex items and the
     space between them collapses. A `gap` restores it.
  2. The elevation strip's labels overlap on short walks (the key label sits on top of the end label, which wraps).
     Labels do not wrap, are spaced, and the key label hides itself when it would collide with the start or end label.
  3. On a phone the Back button grows with the hike name and runs under the HUD chips. It gets a maximum width and the
     name is cut with an ellipsis (the full name stays in the page text for screen readers).
  4. The "Peak Finder · Trail walk" label sits top left on every walk (the later kit template centred it).

It inserts one marked block (CSS + script) before </body> (or at the end of a page that has none) in walks/*/index.html (every walk in walks/manifest.json)
and in the trail-kit template, so new walks get it too. Running it again replaces the block (idempotent).

    python3 pipeline/walks/patch_walk_text.py            # patch every walk and the template
    python3 pipeline/walks/patch_walk_text.py --check    # exit 1 if any page lacks the current block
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

START, END = "<!-- walk text fix -->", "<!-- /walk text fix -->"

CSS = """#backToHike{gap:.35em;box-sizing:border-box;white-space:nowrap}
#backToHike span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#profile .lab{gap:12px}
#profile .lab span{white-space:nowrap}
#scoutLab[data-hidden]{visibility:hidden}
#brand{left:max(16px,env(safe-area-inset-left,0px));transform:none}
@media(max-width:640px){#backToHike{max-width:calc(100vw - 232px)}}"""

# Hide the key label (#scoutLab) when it would touch the start or end label, or just repeats the end label's name.
JS = """(function(){
  var s=document.getElementById('scoutLab'); if(!s||!s.parentElement) return;
  var lab=s.parentElement, a=lab.children[0], b=lab.children[2]; if(!a||!b) return;
  function hit(x,y){return x.left<y.right+8&&x.right+8>y.left}
  function fix(){
    s.removeAttribute('data-hidden');
    var r=s.getBoundingClientRect(), ra=a.getBoundingClientRect(), rb=b.getBoundingClientRect();
    var endName=(b.firstChild&&b.firstChild.textContent||'').replace(/\\s*\\u00b7\\s*$/,'').trim();
    if(hit(r,ra)||hit(r,rb)||(endName&&s.textContent.trim()===endName)) s.setAttribute('data-hidden','');
  }
  fix(); addEventListener('resize',fix); addEventListener('load',fix);
  new MutationObserver(fix).observe(lab,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['style']});
})();"""

BLOCK = f'{START}\n<style id="walkTextFix">\n{CSS}\n</style>\n<script id="walkTextFixJs">\n{JS}\n</script>\n{END}\n'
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
