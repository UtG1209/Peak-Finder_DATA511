# Juni, the 3D explorer on the walks

Juni is an original low-poly explorer (teal vest, sun hat, braids, red bandana, green daypack; our own design, no
third-party character art) who walks the trail on a walk page's 3D terrain as the reader scrolls. She is one shared
script, so adding her to a walk is a small text patch, like the other `pipeline/walks/patch_walk_*.py` patches.

## What she does (third person, every patched walk)
- Stands on the real terrain at the scroll position and walks the route; her stride follows the distance walked.
- Turns round, and the camera with her, when you scroll back.
- At each checkpoint card she takes a photo and a comic bubble pops over her head with that card's title and first
  sentence. A **scroll hold** keeps her at the stop for `DWELL_M` (160 m) of scroll so the bubble can be read.
- Third-person camera: Look left, Look right, Tilt up, Tilt down, Behind her; arrow keys; mouse drag (sideways turns,
  up and down tilts); touch drags sideways only and never blocks vertical scrolling. Tilt is capped at pitch 68
  because a flatter view pulls in the far horizon tiles and the map lags.
- `prefers-reduced-motion`: no walk cycle, no photo pose, no bubble animation, no flash.
- If WebGL or the page globals are missing, she removes herself and the walk works as it did.

## Files
| File | What |
|---|---|
| `walks/_shared/juni/juni.js` | the whole feature; settings (size, stride, hold, colours, bubble wording) at the top |
| `walks/_shared/juni/three.min.js`, `LICENSE` | three.js r152.2 cut to what she uses (451 KB, MIT); loaded once from `_shared`, not copied per walk |
| `pipeline/walks/patch_walk_juni.py` | idempotent text patch: 4 one-line hooks in the page plus one marked `<!-- walk juni -->` block |
| `pipeline/walks/test_patch_walk_juni.py` | tests for the patch |
| `scripts/verify-juni-walk.mjs` | browser check for one patched walk |

## Add Juni to a walk
```bash
python3 pipeline/walks/patch_walk_juni.py <walk_id> --dry-run   # ids as in walks/manifest.json
python3 pipeline/walks/patch_walk_juni.py <walk_id>
python3 pipeline/walks/patch_walk_juni.py <walk_id> --check     # exit 1 if hooks or block are missing
cd walks && python3 -m http.server 5301 &                       # serve the walks
node scripts/verify-juni-walk.mjs <walk_id> --base http://localhost:5301   # needs Playwright (app/node_modules or PLAYWRIGHT_DIR)
```
`--all --dry-run` lists every walk. A page whose hook lines differ from the trail kit's is reported as DIFFERS and left
alone. `--remove` takes her off. Never re-run the kit's tile steps to do this.

**Status on 2026-12-09:** only `mount_washburn` is patched (prototype branch `game/juni-prototype`). A dry run says
the other 22 walks take the same four hooks. Rolling out is a separate step: use the `juni-walk` skill, five walks at a time.

## Known limits
- Each stop makes the scroll track 160 m longer (Grand Canyon has 12 stops).
- The patch matches exact kit text; if the kit changes those lines the patch reports DIFFERS.
- The trail-kit template (`pipeline/trail_kit/template/template.html`) is not patched, so a newly built walk needs the patch run on it.
- The walk's own camera zoom and imagery stay as they are: the imagery is z12 to z16, so Juni is drawn about 40 times
  life size to read at that zoom.
- Not tested on a real phone, with a screen reader, or for frame rate on a weak GPU.
- The hike-page hero clips were recorded without Juni.

## First person (example for the team, not rolled out)
First person is also in `juni.js`: a "First person" button (key V) puts the camera at her eye, 3 m above the ground,
looking along the trail with a head bob, a viewfinder frame and flash at stops, and the bubble pinned at the top. It
**only appears on the walks listed in `FIRST_PERSON_WALKS`** (today `mount_washburn`); other walks get third person only.
Screenshots: `docs/juni/first-person-demo/`.

Honest notes: walking is about 20 to 25 fps on an Apple M4 against 60 in third person; ground within about 20 m is a
smooth blur (imagery stops at z16, elevation at z13) with no trees or rocks, and steep slopes facing the camera read
as dark walls; the field of view and the terrain tile cap use private MapLibre 4.7.1 fields, so recheck after a
MapLibre upgrade. It is a showpiece of the idea, not a shipped feature.

## Legal note
Juni is not any existing character. Do not add artwork, names or outfits copied from a TV or game character.

The `juni-walk` skill lives in `.claude/skills/juni-walk/SKILL.md` (that folder is gitignored in this repo), so a copy is kept in `docs/juni/juni-walk-SKILL.md`: copy it to `.claude/skills/juni-walk/SKILL.md` to use it.
