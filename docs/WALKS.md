# Building a 3D walk: one process, every time

Every walk is built, checked and added to the app by **one command**. It shows you the plan first, runs the steps in order, tests the result,
integrates it into the app and writes a report with a checklist you tick by hand. Nobody improvises, so every walk is comparable.

```bash
# 1. Make a config (once per hike): copy a finished one and edit start, end, boxes and stops
cp pipeline/trail_kit/trails/angels_landing.json pipeline/trail_kit/trails/<new_trail>.json
python3 pipeline/trail_kit/pipeline/check_config.py <new_trail>        # offline sanity check

# 2. See exactly what will happen (changes nothing)
python3 pipeline/walks/build_walk.py <new_trail> --hike-id <app-hike-id> --plan

# 3. Run it (asks "Run these steps now? [y/N]" unless --yes)
pip install -r pipeline/trail_kit/requirements.txt                     # first time only
python3 pipeline/walks/build_walk.py <new_trail> --hike-id <app-hike-id>

# 4. Cross-check by hand: open walks/<new_trail>/BUILD_REPORT.md and tick the checklist
npm run dev      # http://localhost:5173/walks/<new_trail>/index.html?season=summer
```
Read `pipeline/trail_kit/docs/START_HERE_NEW_TRAIL.md` and `LESSONS_LEARNED.md` before the first walk. The 3 existing walks are already built: **never re-run the tile steps on a finished walk**.

## The steps (the same list the tool prints)

| | Step | What happens | What is checked |
|---|---|---|---|
| A1 | Preflight | Reads the kit config, the hike in app data, the manifest. Refuses to touch a finished walk without `--force`. Tests the 4 data hosts. | config, hike id and kit packages exist; hosts reachable (else use the kit's browser fallback) |
| A2 | Config check | Kit `check_config.py`, downloads nothing | boxes nest, start/end inside, tile counts, stops fit every season |
| B1 | OSM trail line | Kit `s1_fetch_osm` | file written |
| B2 | Tiles | Kit `s2_fetch_tiles`: AWS Terrarium DEM, USGS imagery | tiles present |
| B3 | Route | Kit `s3_build_route`: path start to end, elevation every 10 m | route written |
| B4 | Photos | Kit `s4_fetch_photos`: Commons only, open licences only | licences allowed, credits stored |
| B5 | Season overlays | Kit `s6_season_tiles` | overlay tiles written |
| B6 | Walk page | Kit `s5_build_page` | `index.html` written |
| C1 | Structure | Every file the page names exists, the route parses | no missing files |
| C2 | Credits, seasons and navigation | USGS, Terrain Tiles, OpenStreetMap, Commons credited; "illustrative"; four seasons; `?season=`; Back button, the **layout fix block** (`walkTextFix`) the **clouds-off block** (`walkNoClouds`) the **credits-hidden block** (`walkNoCredits`; the credit text stays in the HTML) and the **end block** (`walkEndCentred`), see Rules | all present |
| C3 | Route vs the hike | Start near the trailhead, end near the end point, length vs NPS (0.6 to 1.15), highest point vs NPS (10%) | strict when data is real, loose while fake |
| C4 | Size budget | **45 MB or less after optimization** per walk (aim for 35; raised from 30 on 2026-12-09), all of `walks/` at most 800 MB (`total_budget_mb`), no file over 5 MB | within budget |
| C5 | Season photos | Real photos per season (others borrow one, and the page says so) | counts reported |
| D1 | Copy | `output/<trail>/` to `walks/<walk>/` | files copied |
| D1b | Optimize | `optimize_walk.py`: elevation tiles and season overlays to **lossless** WebP, one shared copy of the clouds; every tile checked against the original | pixel-exact; page references re-checked |
| D2 | Manifest | Adds the walk to `walks/manifest.json` (the single source of truth: `featured` and `walk_path` in app data come from it) | manifest valid |
| D3 | Hike-page profile | Writes `walks/<walk>/profile.json` from the walk's own route, in the app's profile shape, so the hike page and the walk agree | profile valid |
| D4 | App data | Fake data: regenerated. Real data: you re-run the pipeline build | data regenerated |
| D5 | App tests | `npm test`: schemas, manifest, every walk, hike links, route equals profile | all pass |
| D6 | Hero clip (**manual**, not run by `build_walk.py`) | `python3 pipeline/walks/make_clip.py <hike-id>` records the 8 s loop from the real walk page into `app/public/clips/` and refreshes `clips.json`; follow `docs/WALK_CLIPS.md` and look at the contact sheet | 3 files per hike, each video file at most 1.5 MB, `npm run check` (clips rules) green |
| E1 | Report | `walks/<walk>/BUILD_REPORT.md`: what ran, numbers, **checklist to cross-check by hand** | written |
| F1 | Camera controls | `patch_walk_camera.py` on the new walk (2 hooks + load block: look left or right, tilt up or down, reset; shared script `walks/_shared/camera/camera.js`) | never `[FAIL]`: a page the patch cannot take is `[warn] ... DIFFERS` and the build still passes |

Any `[FAIL]` stops the run (the kit's downloads stay cached, so a re-run continues where it stopped). A failed verification copies the walk but does **not** add it to the manifest.

## Re-checking a finished walk (no network)
```bash
python3 pipeline/walks/build_walk.py --verify angels_landing      # C1 to C5, rewrites profile.json and BUILD_REPORT.md, runs app tests
python3 pipeline/walks/build_walk.py --verify-all                 # all walks, read-only (CI runs this)
python3 -m unittest discover -s pipeline/walks -v                 # unit tests of the tooling itself (standard library only)
```

## How it is tested
- **Python** (`pipeline/walks/test_build_walk.py`): route parsing, credits and season checks, size budget (every walk in the manifest, legacy ones too), route-vs-hike tolerances (strict vs fake), profile export, manifest consistency, the layout fix block on every real page and its patch script.
- **Python** (`test_make_clip.py`, `test_share_clouds.py`): clip lookup, output names, the loop cross-fade plan, the size limit, `clips.json`; the cloud redirect and the "never delete a differing copy" rule.
- **Node** (`npm run clips:test`, part of `npm run check`): `scripts/clips-check.mjs` (every walk has a clip, none without a walk, each video file at most 1.5 MB, `clips.json` matches the files) and `scripts/dist-walks-check.mjs` (no build files in `dist/walks`).
- **App** (`app/src/data/walks.test.ts`, part of `npm test`): manifest and `hikes.json` agree both ways (no walk without a hike, no 3D button without a walk), every file a walk names exists,
  credits and seasons are on every page, the walk's route length equals the hike page profile, size budget.
- **CI** (`walks` job): the unit tests and `--verify-all`; plus the performance budget that fails if the first screen ever references `walks/`.

## Rules
1. Walks are **45 MB or less after optimization, aim for 35** (raised from 30 on 2026-12-09; `--verify-all` also caps all of `walks/` at 800 MB) (GitHub Pages stops at 1 GB for the whole site; see `docs/DECISIONS.md`, "Walks: size and hosting"). Elevation tiles, imagery and photos are never lowered in quality. Season overlays are lossless first; `--season-lossy` (q95, only where PSNR >= 45 dB and SSIM >= 0.985) is allowed only when lossless cannot fit the budget, and the walk's `BUILD_REPORT.md` says so (North Cascades is the one case, decided 2026-12-02).
2. A walk exists only if it is in `walks/manifest.json` and its report checklist is ticked. Commit `BUILD_REPORT.md` with the walk.
3. Never hand-edit `featured` or `walk_path` in app data: they come from the manifest.
4. Photos: Public domain, CC0, CC BY, CC BY-SA from Wikimedia Commons only, always credited.
5. The walk page must have a **Back button** to the hike page and keep the Peak Finder look: tracked in `docs/work/Old Plans/design-track.md` (template change, then rebuild pages from cache only).
6. **Layout fix block.** Every walk page carries one marked block (`<style id="walkTextFix">` plus a script) that keeps the Back label's space (`inline-flex` needs a `gap`), stops the elevation strip's labels overlapping, and keeps the Back button off the HUD on a phone. It is in the trail-kit template, so new walks get it; for a page without it run `python3 pipeline/walks/patch_walk_text.py` (text only, safe to repeat; `--check` lists stale pages). `build_walk.py --verify` fails a page that lacks it.
7. **Clouds are off.** Every walk page carries one marked block (`<style id="walkNoClouds">` plus a script) that hides the arrival cloud cover (`#cloudIntro`) and the Back clouds (`#backTransition`), and makes Back leave at once. The pages' own cloud code stays, so removing the block brings the clouds back. It is in the trail-kit template; for a page without it run `python3 pipeline/walks/patch_walk_clouds.py` (text only, safe to repeat; `--check` lists stale pages). `build_walk.py --verify` fails a page that lacks it. Decided 2026-12-03 (`docs/DECISIONS.md`).
8. **Clouds are shared.** No walk ships its own `clouds/` folder: pages point at `walks/_shared/clouds/`. For an older page run `python3 pipeline/walks/share_clouds.py` (it refuses to delete a copy that differs from the shared one).
9. **Build working files stay in git, not on the site.** `BUILD_REPORT.md` and `.optimized.json` are filtered out of `dist/walks` by `app/vite.config.ts`; `scripts/dist-walks-check.mjs` (run by `check-budget.mjs`) fails if one ships.

## Optimizing (quality-safe trimming)
`pipeline/walks/optimize_walk.py` runs inside the build (step D1b) and can be run alone: `python3 pipeline/walks/optimize_walk.py walks/<id> [--source <pristine copy>] [--dry-run]` (needs `pip install -r pipeline/walks/requirements.txt`).

| What | How | Measured on Angels Landing | Quality |
|---|---|---|---|
| Elevation tiles (`dem/`) | PNG to lossless WebP | 11.5 to 8.4 MB | **pixel-exact**, checked file by file (elevation is stored in the colours) |
| Season overlays (`season/`) | PNG to lossless WebP (`--season-lossy` allows q95 where PSNR >= 45 dB) | 14.3 to 9.5 MB | identical pixels |
| Clouds | one shared copy in `walks/_shared/clouds/` | 0.8 to 0 MB | identical files (refuses to merge differing images) |
| Photos, imagery | left alone (re-encoding saved nothing or cost quality) | 2.4 and 6.8 MB | unchanged |

**The three original walks** (run 2026-12-02, decision G6): Angels Landing 34.7 to 26.8 MB and Grand Canyon 31.0 to 26.3 MB, both lossless; North Cascades 37.9 to 23.3 MB, lossless elevation tiles and `--season-lossy` season overlays (worst SSIM 0.9895, a slightly warmer and softer tint); lossless alone left it at 31.0 MB. Before and after tables are in each walk's `BUILD_REPORT.md`.

| Tile pruning | **not done**: wide screens request terrain up to 11 km from the trail | | |

**How we know quality did not drop:** (1) per-file checks inside the optimizer (it aborts if a lossless conversion is not exact); (2) the page is patched and every reference re-checked (an unredirected cloud
reference aborts); (3) before/after screenshots of the real walks at the same scroll positions: 100% identical pixels on 3 of 4 screens, 98.5% on the 4th with a maximum difference of 1/255 (SSIM 0.99996);
(4) a full-walk replay shows the same failed requests as the original (none new). Re-run the comparison for any new walk before committing it:
serve the pristine and optimized copies, scroll to the same positions with `prefers-reduced-motion` set, screenshot both and compare (SSIM/pixel diff).

## Season colours from foliage data
Summer and autumn on a walk are a light tint over the one fixed aerial image plus a colour grading. Since 2026-12-09 the numbers come from data, not from a copy of Mount Washburn's block.

```bash
.venv/bin/python pipeline/walks/foliage.py [walk_id ...]      # downloads once (cached in data/raw/foliage/), writes pipeline/walks/foliage.json
.venv/bin/python pipeline/walks/foliage.py --offline          # rebuild foliage.json from the cache only
python3 pipeline/walks/apply_foliage.py <walk_id> --check      # text only: does the walk match foliage.json? (exit 1 if not)
.venv/bin/python pipeline/walks/apply_foliage.py <walk_id> --dry-run   # tiles in memory, sizes, nothing written
.venv/bin/python pipeline/walks/apply_foliage.py <walk_id>             # apply (--force for angels_landing, north_cascades)
```

- **What grows in the scene:** USGS NLCD 2021 land cover (30 m, MRLC WCS, no key) over the walk's `MID` box (the scene the page shows around the route; decided 2026-12-09 instead of a 300 m route corridor, which missed the hardwoods seen from the trail, e.g. the Smokies' lower slopes). Deciduous share = deciduous + woody wetland + half of mixed forest; forest share = all forest and woody wetland. The tint band `band_m` is the 5th to 95th percentile elevation of the forest pixels (vegetated pixels when fewer than 20 forest pixels), read from the walk's own shipped DEM tiles.
- **How much it greens and browns:** NASA MODIS MOD13Q1 NDVI (250 m, 16-day) from the ORNL DAAC REST API (no key), pixels whose centre is in the same `MID` box, 2015 to 2024 without 2020; median per calendar month (a composite counts for its middle day). Summer = mean of Jul to Sep; drop = (summer - autumn) / summer, where autumn = NDVI on the walk's own typical **peak-colour date** (linear between the monthly medians, each at its 15th).
- **When the colour peaks** (since 2026-12-09, instead of a fixed October): NASA MODIS MCD12Q2 v061 Land Cover Dynamics (500 m, yearly) from the same ORNL DAAC API, same `MID` box and years. Its dates come from the EVI2 cycle: MidGreendown = half of the season's green gone, Dormancy = 85% gone (canopy mostly bare). Peak colour = midway between them (median over years of each year's midpoint); each year uses the box median of the pixels with a cycle, and needs half the pixels to have one; at least 5 of the 9 years. Where MCD12Q2 finds no cycle (deserts and many western conifer scenes: 14 of the 24 walks) the walk falls back to October and `foliage.json` says so (`colour_window: null`, `autumn_basis`). Cached in `data/raw/foliage/mcd12q2/`.
- **The rule** (`season_paint()` in `foliage.py`, tested in `test_foliage.py`): summer alpha = 0.35 x (NDVI summer - 0.2) / 0.6, muted olive greens, saturation +0.04 to +0.12 by the same greenness, hue +8 only where at least 30% is forest (red rock is never greened). Autumn alpha = 0.35 x deciduous share x drop / 0.25; orange-red east of 100 W (maple, oak, hickory), yellow west of it (aspen, cottonwood); saturation +0.06 to +0.18 by deciduous share; hue 0. Both capped at 0.3 (kit lesson: stronger tints looked muddy). Below alpha 0.05, or with no band or no NDVI, a season has no overlay and only the grading changes; an autumn without a tint is never graded more saturated than summer (it would only strengthen the summer greens).
- **Applying it to a walk** (`apply_foliage.py`): draws the summer/autumn overlay tiles with the kit's own `s6_season_tiles.py` functions from the walk's shipped z12 imagery and lossless DEM (no download, no s2/s3), saves them as lossless WebP, patches only the summer and autumn entries of the page's one-line `SEASONS`, updates the kit config and sets `"foliage": true` in the spec (`make_config.py` then reproduces the look; a spec's `season_patch` still wins). It refuses to go over the size budget and is safe to repeat. The per-walk plan and status: `docs/work/foliage-walks-plan.md`.
- **Honest limits** (say these wherever the colours are explained): the season looks are illustrative, not a forecast or this year's colour; they are typical of 2015 to 2024 (2020 out). NDVI shows loss of green, not whether leaves turn red or yellow: the hue is the documented rule above. The numbers describe the whole visible scene, not the trail itself; a 250 m MODIS pixel is wider than a canyon floor (Zion Narrows, Angels Landing), so the greenness there mixes the rims in. The base imagery is one fixed season (mostly late summer); a tint cannot remove colour already in it. The walks map Q4 to autumn; the autumn look is measured at each place's own typical peak-colour date (MCD12Q2), which lies between 29 September (Grinnell) and 29 October (Old Rag), or October where MCD12Q2 has no cycle. The western windows MCD12Q2 finds (late September to mid October) follow snow and curing grass as much as leaves; they score little because those scenes are almost all conifer.
