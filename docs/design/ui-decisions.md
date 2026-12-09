# UI decisions (running log, newest at the bottom of each section)

Decisions the user has made while designing the Hike page, kept here so the Explore pages (guided start, US map) and About follow the same direction. Mockups live in docs/design/hike-page/ (canvas-v2, canvas-v4, canvas-v5, canvas-v6). docs/design/ is gitignored; force-add (git add -f) to commit.

## Direction (approved)
- Keep the v2 structure and the app's own tokens (warm dark and cream canvas, one terracotta accent, Fraunces / Inter / Archivo). The article "9 moves from Claude slop to a real website" is used as refinements on top of it, not a rebuild.
- Moves 1 and 2 of the article (palette sampled from the hero photo, a different typeface) are *proposals only*, not approved. Do not change the palette or fonts without asking.
- The user liked v4/v5: a large, sharp photo that fades into the page; the place name as a huge two-line headline, bottom left, tight tracking (about 108 px, Fraunces); one light direction; one product-only detail (a viewfinder tag locked on the trail); a real nav, one primary button, four real specs; the hero holds with a slow zoom, then sections flow along one numbered ruled line, no fade-in slides; the page ends on a match cut.
- *The 3D walk is the main selling point and leads the hero*: a short muted looping clip of the walk inside the hero photo frame, a "3D walk ready" badge, and a viewfinder tag "Walk this trail in 3D". Hikes without a walk (Anhinga, Zion Narrows) stay a still photo with no badge and no button. The clip is its own small asset in app/public/ (nothing from walks/ may load on the first screen).
- Remove the "Checkpoints and times" table from the Hike page (done on branch remove-checkpoint-table). The stop card, Back/Forward, scrubber and profile carry the times.

## Rejected (do not repeat)
- A full-bleed soft photo hero with a dark blue palette (v3).
- A small pinned photo-wipe story panel on a v2 layout (v3b).
- New charts, mock dashboards or invented numbers in mockups: "no graphs, no values". Reuse the real charts from the built page and real data only; mark anything illustrative.
- The current built v2 page is the baseline the user likes; every new idea must beat it, not replace it.

## How to carry this to the other pages
- Lead with real photography and one clear plain-language answer, not stat cards.
- One light direction, no boxes behind type, a quiet dark area where text sits.
- One detail only Peak Finder has (the trail-marker / viewfinder tag).
- One primary button per screen; the 3D walk is the hero action wherever a hike has one.
- Keep the answer-first, "typical, from past data" rules in CLAUDE.md section 3.

## Process
- Mockups are made by an Opus subagent into a new canvas-vN/ folder each time; earlier versions stay untouched. The user picks, then we build it into the app on a branch.
