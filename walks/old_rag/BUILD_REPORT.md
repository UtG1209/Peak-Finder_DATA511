# Walk build report: old_rag

- Hike: **Old Rag Circuit (Shenandoah National Park)** (`old-rag`)  ·  kit trail: `old_rag`  ·  mode: build
- Generated: 2026-12-09 18:04  ·  Python 3.15.2
- Reproduce: `python3 pipeline/walks/build_walk.py old_rag --hike-id old-rag`  ·  re-check only: `python3 pipeline/walks/build_walk.py --verify old_rag`

## What ran
| Step | Name | Result | Detail |
|---|---|---|---|
| A1 | Preflight | WARN | unreachable: Overpass (use the kit's browser fallback, README section 6) |
| A2 | Config check | PASS | 1s |
| B1 | OSM trail line | PASS | 0s |
| B2 | Elevation and imagery tiles | PASS | 0s |
| B3 | Route | PASS | 0s |
| B4 | Photos | PASS | 0s |
| B5 | Season overlays | PASS | 7s |
| B6 | Walk page | PASS | 0s |
| D1 | Copy into walks/ | PASS | copied pipeline/trail_kit/output/old_rag -> walks/old_rag/ |
| D1b | Optimize (lossless) | PASS | 8.1 MB -> 7.3 MB, worst quality score dem 1.0000, season 1.0000, photos 1.0000 |
| C1 | Structure | PASS | 9 referenced files exist, route has 1455 points |
| C2 | Credits, seasons and navigation | PASS | credits, four seasons, back link and optional back/times parameters present |
| C3 | Route vs the hike | PASS | start near trailhead: 0 m from 'Old Rag Lower Lot (Old Rag Access Trail)' (limit 300 m) |
| C3 | Route vs the hike | PASS | length vs NPS: route 14.54 km vs NPS 15.13 km loop (ratio 0.96; OSM shortens switchbacks, 0.6 to 1.15 is normal) |
| C3 | Route vs the hike | PASS | highest point vs NPS: route 3,270 ft vs NPS 3,258 ft (0% apart) |
| C4 | Size budget | PASS | 7.3 MB in 210 files (budget 30 MB); largest photos/scramble.jpg 0.2 MB |
| C5 | Season photos | WARN | base photos 6; per season spring 0, summer 0, autumn 0, winter 0; no own photo in: spring, summer, autumn, winter |
| D2 | Manifest | PASS | walks/manifest.json lists 23 walks |
| D3 | Hike-page profile | PASS | profile.json: 1455 points, 8 checkpoints, scale 1.041 |
| D5 | App tests | FAIL | app tests failed: read the output above |

## Numbers
| | |
|---|---|
| Route length (walk) | 14.54 km |
| NPS length / highest point | 9.4 mi loop, 3,258 ft high |
| Climb along the route | 1001 m |
| Highest point on the route | 997 m |
| Files / size | 210 files, 7.3 MB |
| Real photos | base 6; spring 0, summer 0, autumn 0, winter 0 |

## Cross-check by hand (tick each box, then commit this file)
Open the walk locally: `npm run dev` then http://localhost:5173/walks/old_rag/index.html?season=summer (also winter, spring, autumn).

- [ ] **Start**: the first stop is the NPS trailhead (name and photo agree).
- [ ] **End**: the last stop is the end point the NPS page describes for this hike.
- [ ] **Length**: the walk says 14.54 km; the NPS says 9.4 mi loop, 3,258 ft high. Same endpoints? Any gap explained (OSM shortens switchbacks)?
- [ ] **Stops**: every stop photo shows what its title says.
- [ ] **Seasons**: all four buttons work; `?season=` opens the right one; seasons with no own photo say they borrow another (counts above).
- [ ] **Camera**: scroll start to end once. The dot follows the trail, the camera is never inside rock, nothing spins on switchbacks.
      Screenshots: `cd pipeline/trail_kit && SEASON=winter SHOTS=0,0.5,1 node tools/screenshot_test.js old_rag`.
- [ ] **Illustrative**: the page says the season map is illustrative (snow lines are assumptions); you agree the snow line looks plausible.
- [ ] **Hike page**: open `#/hike/old-rag`; "Walk it in 3D" opens this walk on the season of the chosen quarter.
- [ ] **Size**: within the manifest budget (or an exemption is noted in walks/manifest.json).
- [ ] **Credits**: USGS, Terrain Tiles (Mapzen / AWS), OpenStreetMap and each photo's Commons credit are in the page's HTML (the sources strip and the photo credits are hidden on screen by `patch_walk_credits.py`).

Checkpoints (2026-12-09): the last stop card sits at 0.995 (within 100 m of the end) so the end is one checkpoint, Old Rag Lower Lot; the duplicate 'Start of the Ridge Trail' at 150 m stays (kit limitation: the first card cannot sit at 0).
