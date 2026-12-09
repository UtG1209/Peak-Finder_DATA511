# Rolling Juni (3D walk + teleport) out to every hike

Do this only after the 2D guide and the Mount Washburn trial have been tried locally and the user says go. Status: DONE 2026-12-09: all 23 walks patched, verified (26 checks) and in `teleportHikes`. This file stays as the procedure for new walks. End state: all 23 walks patched and all 23 ids in `teleportHikes`, so the arrival and the lead-in are the same everywhere.

## What "a hike has Juni" means
1. Its walk page carries the 3D Juni (four hooks and the `<!-- walk juni -->` block from `pipeline/walks/patch_walk_juni.py`).
The sky-fall arrival then plays on every load of that walk page, whoever sends the visitor (link, refresh, hike page).
2. Separately, for the hike page's lead-in, its **hike id** is listed in `teleportHikes` in `app/public/juni/lines.json`, so the "Walk this trail in 3D" click plays the teleport (the 2D Juni says her line, the flash plays, `sessionStorage['juni-teleport']` is set; the walk then says "Landed!" instead of "Teleported in!").
Both are needed for the full hand-over. A hike in `teleportHikes` whose walk lacks the patch would flash and then arrive with nothing, so never add the id before the patch is applied and checked.

## Before starting
- The 2D guide PRs and PR #50 (3D Juni) are merged to `main`; branch from `main`.
- `python3 pipeline/walks/patch_walk_juni.py --all --dry-run` says every remaining walk takes the hooks (no DIFFERS). A DIFFERS walk is handled alone and not edited by hand; ask first.
- Decide per walk the camera: the walks share PITCH 55 / ZOOM 15.4 in the trial; long or very short trails may need their own zoom (report, do not tune without the user).

## Commands
```bash
node scripts/juni-rollout-preflight.mjs <walk_id> | --all           # static facts and warnings, no browser (also: patch_walk_juni.py <id> --preflight)
python3 pipeline/walks/patch_walk_juni.py <walk_id> [--dry-run|--check|--remove]
node scripts/verify-juni-walk.mjs <walk_id> [--port N | --base URL] [--out DIR]   # desktop + phone, one PASS/FAIL line; serves walks/ itself without --port
node scripts/verify-juni-walk.mjs --all                             # every patched walk, sequential
```
`PLAYWRIGHT_DIR` points at a playwright install if `app/node_modules` has none. Scratch folder default: `$TMPDIR/juni-check/<walk_id>`.

## Per walk acceptance checklist (tick every line before reporting)
1. Preflight clean, or every warning reviewed and noted in the report.
2. `patch_walk_juni.py <id>` then `--check` exits 0 (it also prints the shared script version).
3. `verify-juni-walk.mjs <id>` prints `PASS` (it covers desktop 1400x800 and phone 390x844).
4. Last-stop behaviour: `7_last_before_end.png` has no bubble, `8_end.png` has the last bubble, the HUD at the full distance, card and bubble not overlapping badly.
5. Screenshots looked at: `0_trailhead.png` (size), `1_walk.png`, `2_stop.png`, `9_phone_end.png`, `10_phone_stop.png`, `5_landed.png` (she lands on the trailhead, not in the air or underground).
6. Camera zoom/pitch suits the walk (report short or long trails and unusual PITCH/ZOOM, do not tune them).
7. Only then (the lead, after the batch) add the hike id to `teleportHikes` in `app/public/juni/lines.json`, LAST. Never before the patch passes.
8. End to end locally: hike page, click the walk tag, teleport, land, scroll to the end.

## Known pitfalls (found in the Mount Washburn trial, now checked by the tools)
- **Summit bubble early.** With a hold and a 45 m radius the last bubble showed 100+ m of scroll before the end while the HUD already read the full distance. Fixed in `juni.js`: a last stop within 5% of the end moves to the end, no hold, 2 m radius, card at the end of the track. verify checks hidden just before, shown at the very end.
- **Bubble overlaps** the story card or leaves the screen (phone). verify checks the bubble rectangle at every stop on desktop and phone and warns when it overlaps the end card.
- **Holds make long scrolls.** Each stop but the last adds 160 m of scroll: short trails with several stops are mostly hold (Anhinga 41%). Preflight prints the hold share; review above 40%.
- **Camera zoom per walk.** Walks carry their own PITCH and ZOOM (43 to 64, 14.8 to 16); Juni is drawn at a fixed 75 m, so on-screen size changes with zoom. verify requires 20 to 90 px tall at the trailhead. Report, do not tune.
- **Tilt lag at high pitch.** MapLibre 4 lags above pitch 68, so `MAX_PITCH` caps it; verify presses Tilt up eight times and checks the pitch.
- **three.js is loaded locally** (`walks/_shared/juni/three.min.js`, a cut build without `RingGeometry` or named constants); never load a CDN copy, never use constants such as `AdditiveBlending` by name.
- **bfcache arrival.** The arrival must not replay when the page comes back from the back-forward cache (`pageshow` persisted); it plays on every fresh load, and scrolling ends it at once. While it plays, stops are off (verify ends it with a wheel event before sampling).
- **Stale hooks or script.** The block loads `juni.js?v=<JUNI_VERSION>`; `patch_walk_juni.py --check` reports STALE when it does not match. Bump `JUNI_VERSION` whenever hold rules or hooks change and re-patch.
- Zero stops, one stop, stops closer than the hold, a first stop at 0 and loops are handled in `juni.js` (zero stops: no hold, no bubble; a loop's start and end coincide but stops use distance along the trail).

## Per walk (the `juni-walk` skill in `docs/juni/juni-walk-SKILL.md` has the same steps)
1. `patch_walk_juni.py <walk_id>`, `--check`; 2. `verify-juni-walk.mjs <walk_id> --port <port> --out <scratch>/<walk_id>`; 3. read the screenshots; 4. report. The lead adds `teleportHikes` ids.

## Batches
Five subagents at a time, one walk each, own port (5311 to 5315 first batch, 5316 to 5320 next, never 4173, 5199, 5301, 5321, 4393), own scratch folder (`<scratch>/<walk_id>`). Wait for a batch to finish before the next. Who may edit what: a subagent edits only `walks/<its walk_id>/index.html` (through `patch_walk_juni.py`, never by hand) and its scratch folder. It must not edit `walks/_shared/juni/`, `app/`, `app/public/juni/` (the lead adds ids to `lines.json` after each batch), the scripts, the docs, or another walk; if a walk needs a code change it reports and stops. Start only servers you started yourself and stop only those. Report format (exactly, per walk): one line `PASS|FAIL <walk_id>: ...` pasted from verify, then `shots: <folder>`, then `issues:` (preflight warnings that mattered, anything odd, or `none`). Never run more than 5 browser checks at once (software-rendered Chromium overloaded the machine before). 22 walks = 5 batches (5, 5, 5, 5, 2). Do not re-run the trail kit's tile steps.

## After all batches
- `python3 pipeline/walks/patch_walk_juni.py --all --check`, `python3 pipeline/walks/test_patch_walk_juni.py`, `python3 pipeline/walks/build_walk.py --verify-all`, `npm run check`, `npm run e2e` (PW_PORT=4391).
- Confirm `teleportHikes` holds all 23 hike ids and every one has a passing verify.
- Update `docs/JUNI.md` (status), `CLAUDE.md` section 8 (Juni line: all walks), and the `juni-walk` skill copy; ask the user before committing.
- The hero clips on the hike pages were recorded without Juni; re-recording is a separate job (one hike at a time).

## Also decide when rolling out
- `FIRST_PERSON_WALKS` in `walks/_shared/juni/juni.js`: still only the demo walk unless the user says otherwise.
- New walks built later: the trail-kit template is not patched, so run `patch_walk_juni.py <new walk>` and add the hike id to `teleportHikes`; consider adding the patch to `build_walk.py`.
- Scroll length grows 160 m per stop except the last (Grand Canyon has 12 stops); see the hold% column of the preflight table.
- `build_walk.py ... --juni` (step F1) runs the patch and the preflight on a new walk and never fails the build; verify and `teleportHikes` stay manual (`juni-kit/NEW_HIKE.md`). The whole procedure, batch protocol and a shareable zip: `juni-kit/` (`npm run juni:kit`).

## Preflight result (2026-12-09, `node scripts/juni-rollout-preflight.mjs --all`)
Columns: trail length km, stops, smallest gap between stops (m), last stop to the end (m), loop, share of the scroll that is holds, track height, PITCH/ZOOM. 0 blocked, 15 walks with warnings; none blocks the patch.
```
walk                           km stops  minGap  toEnd loop  hold%   track  pitch/zoom  state
angels_landing                3.3     7     231     50  no      22  1500vh  64/15.9     unpatched
grand_canyon                 15.8    12     520     32  no      10  6500vh  45/15.3     unpatched
north_cascades                9.4    11     339     19  no      15  4060vh  50/15.4     unpatched
mount_washburn                5.6     3    1914     56  no       5  2170vh  55/15.4     patched
fairy_falls_only              4.0     2    3888     40  no       4  1630vh  50/15.2     unpatched
grinnell_glacier_overlook     8.4     2    8185     84  no       2  3620vh  50/15.2     unpatched
highline_to_granite_park     12.0     4    3007    120  no       4  5500vh  43/14.8     unpatched
half_dome                    13.4     3    2013    134  no       2  5860vh  50/15.2     unpatched
delicate_arch                 2.5     3     722     25  no      11  1090vh  50/15.2     unpatched
navajo_queens_garden          4.3     4    1128     43  yes     10  2100vh  50/15.2     unpatched
skyline_trail                 9.0     3    3512     90  yes      3  3980vh  50/15.2     unpatched
mesa_arch                     0.5     2     534      5  no      23   700vh  50/16       unpatched
cadillac_north_ridge          3.7     2    3625     37  no       4  1590vh  50/15.2     unpatched
inspiration_point             4.3     2    4178     43  no       4  2060vh  50/15.2     unpatched
alum_cave_leconte             8.1     3    3142     81  no       4  3620vh  50/15.2     unpatched
ryan_mountain                 2.3     2    2245     23  no       7  1090vh  50/15.2     unpatched
general_sherman_tree          0.7     2     732      7  no      18   800vh  50/16       unpatched
clingmans_dome                1.0     2     996     10  no      14   800vh  50/16       unpatched
emerald_lake                  2.2     3     842     22  no      13  1300vh  50/15.2     unpatched
moro_rock                     0.4     2     389      4  no      29   700vh  50/16       unpatched
longs_peak                   10.4     3    1979    104  no       3  5430vh  50/15.2     unpatched
anhinga_trail                 0.5     3     230      5  no      41   300vh  50/16       unpatched
zion_narrows                  7.3     5     798     73  no       8  3400vh  50/15.2     unpatched
```
Warnings to review (the rest are informational):
```
  angels_landing: stops 231 m apart, closer than 2x hold (320 m): bubbles will chain
  angels_landing: unusual camera PITCH 64 / ZOOM 15.9 (walks use 50 to 55 / 15.2 to 16; Juni size and tilt lag depend on it)
  grand_canyon: long trail (15.8 km): check zoom 15.3
  grinnell_glacier_overlook: last stop 84 m before the end: juni.js moves it to the end (check the summit card still fits the spot)
  highline_to_granite_park: last stop 120 m before the end: juni.js moves it to the end (check the summit card still fits the spot)
  highline_to_granite_park: unusual camera PITCH 43 / ZOOM 14.8 (walks use 50 to 55 / 15.2 to 16; Juni size and tilt lag depend on it)
  half_dome: last stop 134 m before the end: juni.js moves it to the end (check the summit card still fits the spot)
  navajo_queens_garden: loop (start and end 0 m apart): stops use distance along the trail, so the end stop waits for the end of the scroll; check the arrival at the trailhead
  skyline_trail: last stop 90 m before the end: juni.js moves it to the end (check the summit card still fits the spot)
  skyline_trail: loop (start and end 0 m apart): stops use distance along the trail, so the end stop waits for the end of the scroll; check the arrival at the trailhead
  mesa_arch: short trail (545 m): check Juni size and zoom 16
  alum_cave_leconte: last stop 81 m before the end: juni.js moves it to the end (check the summit card still fits the spot)
  general_sherman_tree: short trail (747 m): check Juni size and zoom 16
  clingmans_dome: short trail (1016 m): check Juni size and zoom 16
  moro_rock: short trail (397 m): check Juni size and zoom 16
  longs_peak: last stop 104 m before the end: juni.js moves it to the end (check the summit card still fits the spot)
  anhinga_trail: stops 230 m apart, closer than 2x hold (320 m): bubbles will chain
  anhinga_trail: holds are 41% of the scroll (320 m of 790 m): short trail or many stops, check the feel
  anhinga_trail: short trail (470 m): check Juni size and zoom 16
  zion_narrows: last stop 73 m before the end: juni.js moves it to the end (check the summit card still fits the spot)

23 walks, 0 blocked, 15 with warnings
```

## Checklist (23 walks)
| walk id | hike id (for `teleportHikes`) | status | verified (date) | notes |
|---|---|---|---|---|
| angels_landing | angels-landing | [ ] | | |
| grand_canyon | bright-angel-trail | [ ] | | |
| north_cascades | cascade-pass-sahale | [ ] | | |
| mount_washburn | mount-washburn | done (trial) | | |
| fairy_falls_only | fairy-falls-grand-prismatic | [ ] | | |
| grinnell_glacier_overlook | grinnell-glacier | [ ] | | |
| highline_to_granite_park | glacier-highline | [ ] | | |
| half_dome | half-dome | [ ] | | |
| delicate_arch | delicate-arch | [ ] | | |
| navajo_queens_garden | navajo-loop-queens-garden | [ ] | | |
| skyline_trail | skyline-trail | [ ] | | |
| mesa_arch | mesa-arch | [ ] | | |
| cadillac_north_ridge | cadillac-north-ridge | [ ] | | |
| inspiration_point | inspiration-point | [ ] | | |
| alum_cave_leconte | alum-cave-leconte | [ ] | | |
| ryan_mountain | ryan-mountain | [ ] | | |
| general_sherman_tree | general-sherman-tree | [ ] | | |
| clingmans_dome | clingmans-dome | [ ] | | |
| emerald_lake | emerald-lake | [ ] | | |
| moro_rock | moro-rock | [ ] | | |
| longs_peak | longs-peak | [ ] | | |
| anhinga_trail | anhinga-trail | [ ] | | |
| zion_narrows | zion-narrows | [ ] | | |
