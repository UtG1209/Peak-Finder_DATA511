# Juni, the 3D explorer on the walks

Juni is an original low-poly explorer (teal vest, sun hat, braids, red bandana, green daypack; our own design, no
third-party character art) who walks the trail on a walk page's 3D terrain as the reader scrolls. She is one shared
script, so adding her to a walk is a small text patch, like the other `pipeline/walks/patch_walk_*.py` patches.

## What she does (third person, every patched walk)
- Stands on the real terrain at the scroll position and walks the route; her stride follows the distance walked.
- Turns round, and the camera with her, when you scroll back.
- At each checkpoint card she takes a photo and a comic bubble pops over her head with that card's title and first
  sentence. A **scroll hold** keeps her at the stop for `DWELL_M` (160 m) of scroll so the bubble can be read. The **last stop** is the exception (decided 2026-12-09): when it sits within 5% of the end of the trail it moves to the very end, gets no hold and a 2 m radius, so its bubble shows only when the scroll bottoms out and the HUD has reached the full distance (and its card sits at the very end of the track). A last stop further from the end is a normal stop. The bubble is the 2D guide's manga bubble (paper, ink outline, tail, sound-effect heading, burst for the landing line), copied into `juni.js` because walks cannot load from `app/public`.
- **Summit celebration** (2026-12-09.5): when she reaches the very end of the trail (within `END_NEAR_M`, so the last-stop bubble shows) she jumps 3 times in 1.2 s with both arms up and one full spin, a 30-piece confetti burst (flat boxes, this `three.min.js` has no `Points`: made once, moved in place, disposed with the layer) rises behind her, and the bubble is a burst with a heading from `SUMMIT_WORDS` (`SUMMIT!`, `WE DID IT!`, `TRAIL COMPLETE!`, never the same twice in a row) over the usual fact line. It plays once per arrival at the end and again after she has left the end and come back; never during the arrival, in first person or with reduced motion (then only the bubble). A walk with no last stop celebrates at `TOTAL` with no bubble. Debug: `Juni.celebAt = <ms>` freezes the celebration at that time, `Juni.celebrating`, `Juni.celebCount`.
- Third-person camera: Look left, Look right, Tilt up, Tilt down, Behind her; arrow keys; mouse drag (sideways turns,
  up and down tilts); touch drags sideways only and never blocks vertical scrolling. Tilt is capped at pitch 68
  because a flatter view pulls in the far horizon tiles and the map lags.
- `prefers-reduced-motion`: no walk cycle, no photo pose, no bubble animation, no flash, no celebration.
- If WebGL or the page globals are missing, she removes herself and the walk works as it did.

## Files
| File | What |
|---|---|
| `walks/_shared/juni/juni.js` | the whole feature; settings (size, stride, hold, colours, bubble wording) at the top |
| `walks/_shared/juni/three.min.js`, `LICENSE` | three.js r152.2 cut to what she uses (451 KB, MIT); loaded once from `_shared`, not copied per walk |
| `pipeline/walks/patch_walk_juni.py` | idempotent text patch: 4 one-line hooks in the page plus one marked `<!-- walk juni -->` block |
| `pipeline/walks/test_patch_walk_juni.py` | tests for the patch |
| `scripts/verify-juni-walk.mjs` | browser check (desktop and phone) for one patched walk or `--all`; one PASS/FAIL line per walk |
| `scripts/juni-rollout-preflight.mjs` | static per-walk facts and warnings (stops, spacing, holds, camera), no browser |

## Add Juni to a walk
```bash
python3 pipeline/walks/patch_walk_juni.py <walk_id> --dry-run   # ids as in walks/manifest.json
python3 pipeline/walks/patch_walk_juni.py <walk_id>
python3 pipeline/walks/patch_walk_juni.py <walk_id> --check     # exit 1 if hooks or block are missing
python3 pipeline/walks/patch_walk_juni.py <walk_id> --preflight # static facts and warnings first (same as node scripts/juni-rollout-preflight.mjs)
node scripts/verify-juni-walk.mjs <walk_id>                      # serves walks/ itself; or --port 5311 / --base url; needs Playwright (app/node_modules or PLAYWRIGHT_DIR)
node scripts/verify-juni-walk.mjs --all                          # every patched walk, one after the other
```
`--check` also prints the shared script version (`JUNI_VERSION` in `juni.js`) and the block loads `juni.js?v=<version>`, so
bumping the version makes every patched page STALE until `patch_walk_juni.py <id>` is run again (it replaces the block).
`--all --dry-run` lists every walk. A page whose hook lines differ from the trail kit's is reported as DIFFERS and left
alone. `--remove` takes her off. Never re-run the kit's tile steps to do this.

**Status on 2026-12-09:** all 23 walks are patched (shared script version in `walks/_shared/juni/juni.js`), every one passed `verify-juni-walk.mjs` (26 checks, desktop and phone), and all 23 hike ids are in `teleportHikes`. A new walk: `build_walk.py --juni`, or `patch_walk_juni.py <walk_id>` then verify, then `juni-teleport.mjs add <hike-id>`.

## Known limits
- Each stop except the last makes the scroll 160 m longer (Grand Canyon has 12 stops); `--preflight` prints the hold share of the scroll per walk. Rollout facts and pitfalls: `docs/juni/ROLLOUT.md`.
- The patch matches exact kit text; if the kit changes those lines the patch reports DIFFERS.
- The trail-kit template (`pipeline/trail_kit/template/template.html`) is not patched on purpose: a new walk gets Juni from `build_walk.py ... --juni` (step F1) or `patch_walk_juni.py`, then verify and `teleportHikes` (`juni-kit/NEW_HIKE.md`).
- The walk's own camera zoom and imagery stay as they are: the imagery is z12 to z16, so Juni is drawn about 40 times
  life size to read at that zoom.
- Not tested on a real phone, with a screen reader, or for frame rate on a weak GPU.
- The hike-page hero clips were recorded without Juni.

## The 2D guide (the same character, across the app)

An original manga-style Juni (ink outline, halftone shadows, comic bubble, speed lines) guides the visitor through the app. She is drawn as one inline SVG by a plain script, so she is never bundled and loads after the window `load` event plus idle time.

| File | What |
|---|---|
| `app/public/juni/juni2d.js` | the art, the poses and the guide (`window.JuniGuide`: `stand`, `moveTo`, `point`, `say`, `idleNudge`, `hide`, `mute`, `teleport`) |
| `app/public/juni/guide-core.js` | pure logic (`pickLine`: which line, said-once and last-text memory, nudge rate limit); tested by `scripts/juni-core.test.mjs` (`npm run juni:test`) |
| `app/public/juni/lines.json` | everything she says, plus `teleportHikes` |
| `app/public/juni/preview.html` | a page that shows every pose and face, at 64 and 220 px too, with theme and reduced-motion toggles (open `/juni/preview.html`) |
| `app/src/lib/useJuni.ts` | loads the script for React screens (Explore, hike page) |
| `app/public/flow/*/` | landing, choice and random pages load her with a small inline loader; random uses `random/juni-hook.js` |
| `app/e2e/juni.spec.ts` | browser tests: flow, mute, reduced motion, teleport, axe |

### Her items, poses and faces (2026-12-09)
Her own signature items, drawn in the same ink and halftone style (colours are `--juni-brass`, `--juni-map*`, `--juni-whistle`, `--juni-lanyard` in both `tokens.css` files):
- a **brass compass charm** on her daypack's chest strap, always drawn; its needle swings while she walks, falls, lands or jumps;
- a **folding trail map**: pose `map` (held open in both hands, she looks over it), `map-point` (map in one hand, points with the other; the guide uses `map-point-l` when the anchor is on her left);
- a **trail whistle** on a lanyard: pose `whistle` (blows it, with a `TWEET!` sound effect and sound lines);
- pose `compass` (the compass in her palm, needle settling), pose `summit` (both arms up, jumping, proud face, a one-off confetti burst).

Faces work with any pose: `happy`, `wink`, `surprised`, `proud`, `sleepy`, `worried`, `determined`, `cheeky` (`Juni2D.FACES`). A pose picks its own face (`summit` -> `proud`); override with `Juni2D.create({pose, face})`, `JuniGuide.pose(name, {face})` or `stand({face})`. Where they are used: landing (whistle on arrival, then points at Start hiking), choice (compass at the post, then hands up), Explore step 0 (`map-point` at the home city for 3.5 s, `map` on a phone), Show hikes (`determined`), random selector landed (`summit`). With reduced motion: still poses, no confetti, sparkles or needle swing. Muted: nothing drawn.

Anchors are `data-juni="..."` attributes on the elements she stands next to (`start`, `arm-random`, `arm-find`, `city`, `quarter`, `limits`, `go`, `open-hike`, `walk-tag`).

### Changing what she says (no code needed)
Open `app/public/juni/lines.json`. Each entry is `"page.step": { "first": "...", "returning": "..." }`. `first` is said on a visitor's first visit, `returning` (a string or an array of variants, one picked at random) on a returning visitor's first speak of a session, and `again` (an array of 3 to 5 variants, each at most 90 characters) whenever the step already spoke this session, for example after Back, so she is never silent on a revisit. An `again` line is never the same text as the last one said for that key, is limited to one per 4 s per page, is skipped while the user types or drags a slider, and is replayed once when the browser restores a page from its back/forward cache (in the app, each screen says its own step again when it opens). To add variants, append strings to the key's `again` array and run `npm run juni:test`. Change only the text inside the quotes and keep the commas and quotes balanced (a JSON checker such as jsonlint.com helps). `"burst": true` draws a shout balloon; `"sr": false` stops screen readers hearing the line when the page already says the same thing. Keep lines short and friendly. If the file is broken she falls back to saying nothing. Run `npm run juni:test` and `npm run check` afterwards.

### Mute, reduced motion, other safety
- **Mute Juni** (a visible button, `aria-pressed`) stores `pf-juni = off` in localStorage, so it holds on every page. Muted means nothing is drawn and the teleport lead-in is skipped.
- With `prefers-reduced-motion` she is a still pose with her bubble: no fall, no walk, no teleport.
- She never takes focus or blocks a click (only the Mute button takes clicks), and nothing she says is the only place an instruction appears. Each step speaks its first or returning line once per visit and `again` variants after that; each page nudges at most twice.
- She is not on the About page. Nothing under `walks/` loads from the 2D guide; `scripts/check-budget.mjs` enforces that and a 60 KB gzip cap.

### Teleport hand-over
On the hike page, for a hike id in `teleportHikes`, the walk link plays her line and a flash, writes `sessionStorage['juni-teleport']`, then opens the walk. The walk's 3D Juni plays her sky-fall arrival on every fresh load; the flag only picks the wording ("Landed!"). Rollout to the other 22 walks: `docs/juni/ROLLOUT.md`.

## First person (example for the team, not rolled out)
First person is also in `juni.js`: a "First person" button (key V) puts the camera at her eye, 3 m above the ground,
looking along the trail with a head bob, a viewfinder frame and flash at stops, and the bubble pinned at the top. It
**only appears on the walks listed in `FIRST_PERSON_WALKS`** (today `mount_washburn`); other walks get third person only.
Screenshots: `docs/juni/first-person-demo/`.

Honest notes: walking is about 20 to 25 fps on an Apple M4 against 60 in third person; ground within about 20 m is a
smooth blur (imagery stops at z16, elevation at z13) with no trees or rocks, and steep slopes facing the camera read
as dark walls; the field of view and the terrain tile cap use private MapLibre 4.7.1 fields, so recheck after a
MapLibre upgrade. It is a showpiece of the idea, not a shipped feature.

## Arrival
Every fresh load of a patched walk page (shared link, refresh, direct URL, from the hike page) plays an arrival when
the layer is added: a light beam (0.3 s), a 1.4 s sky-fall (`drop` metres added to the height in `draw()`, easing to 0,
arms up), a dust ring and a small squash on landing, then a bubble that goes after 4.5 s. The words depend on the old
flag `sessionStorage['juni-teleport']` (a timestamp younger than 30 s, set by the hike page's lead-in; always read once
and removed): with it "Landed! Scroll and I'll walk it with you." (same words as `walk.landed` in the 2D guide's
lines.json), without it "Teleported in! Scroll and I'll walk it with you." Both are constants in `juni.js`. It never
blocks scrolling: any wheel, touch or key press, or a scroll of more than 2 px, ends it at once (the browser's own
scroll restore on load does not). With `prefers-reduced-motion` there is no beam or fall, only the bubble at the
trailhead. It is skipped when the page returns from the back-forward cache, in first person (a saved first-person choice
skips the whole arrival, bubble included: no one to watch her) and when the layer failed. It only draws Juni and moves
no camera. `scripts/verify-juni-walk.mjs` checks all of this. This `three.min.js` build has no `RingGeometry` or named
blending constants, so the ring is a flat torus and the materials use `blending: 2, side: 2`.

## Legal note
Juni is not any existing character. Do not add artwork, names or outfits copied from a TV or game character.

The `juni-walk` skill lives in `.claude/skills/juni-walk/SKILL.md` (that folder is gitignored in this repo), so a copy is kept in `docs/juni/juni-walk-SKILL.md`: copy it to `.claude/skills/juni-walk/SKILL.md` to use it.
