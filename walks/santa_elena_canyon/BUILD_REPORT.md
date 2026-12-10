# Walk build report: santa_elena_canyon

- Hike: **Santa Elena Canyon (Big Bend National Park)** (`santa-elena-canyon`)  ·  kit trail: `santa_elena_canyon`  ·  mode: build
- Generated: 2026-12-09 18:03  ·  Python 3.15.2
- Reproduce: `python3 pipeline/walks/build_walk.py santa_elena_canyon --hike-id santa-elena-canyon`  ·  re-check only: `python3 pipeline/walks/build_walk.py --verify santa_elena_canyon`

## What ran
| Step | Name | Result | Detail |
|---|---|---|---|
| A1 | Preflight | WARN | unreachable: Overpass (use the kit's browser fallback, README section 6) |
| A2 | Config check | PASS | 0s |
| B1 | OSM trail line | PASS | 37s |
| B2 | Elevation and imagery tiles | PASS | 4s |
| B3 | Route | PASS | 0s |
| B4 | Photos | PASS | 2s |
| B5 | Season overlays | PASS | 4s |
| B6 | Walk page | PASS | 0s |
| D1 | Copy into walks/ | PASS | copied pipeline/trail_kit/output/santa_elena_canyon -> walks/santa_elena_canyon/ |
| D1b | Optimize (lossless) | PASS | 4.0 MB -> 3.6 MB, worst quality score dem 1.0000, season 1.0000, photos 1.0000 |
| C1 | Structure | PASS | 7 referenced files exist, route has 152 points |
| C2 | Credits, seasons and navigation | PASS | credits, four seasons, back link and optional back/times parameters present |
| C3 | Route vs the hike | PASS | start near trailhead: 0 m from 'Santa Elena Canyon Trailhead' (limit 300 m) |
| C3 | Route vs the hike | PASS | end near end point: 0 m from 'End of Santa Elena Canyon Trail' (limit 300 m) |
| C3 | Route vs the hike | PASS | length vs NPS: route 1.50 km vs NPS 1.37 km one way (ratio 1.10; OSM shortens switchbacks, 0.6 to 1.15 is normal) |
| C3 | Route vs the hike | PASS | highest point vs NPS: route 2,319 ft vs NPS 2,310 ft (0% apart) |
| C4 | Size budget | PASS | 3.6 MB in 95 files (budget 30 MB); largest photos/destination.jpg 0.1 MB |
| C5 | Season photos | WARN | base photos 4; per season spring 0, summer 0, autumn 0, winter 0; no own photo in: spring, summer, autumn, winter |
| D2 | Manifest | PASS | walks/manifest.json lists 23 walks |
| D3 | Hike-page profile | PASS | profile.json: 152 points, 4 checkpoints, scale 0.91 |
| D5 | App tests | FAIL | app tests failed: read the output above |

## Numbers
| | |
|---|---|
| Route length (walk) | 1.5 km |
| NPS length / highest point | 1.7 mi round-trip, 2,310 ft high |
| Climb along the route | 300 m |
| Highest point on the route | 707 m |
| Files / size | 95 files, 3.6 MB |
| Real photos | base 4; spring 0, summer 0, autumn 0, winter 0 |

## Cross-check by hand (tick each box, then commit this file)
Open the walk locally: `npm run dev` then http://localhost:5173/walks/santa_elena_canyon/index.html?season=summer (also winter, spring, autumn).

- [ ] **Start**: the first stop is the NPS trailhead (name and photo agree).
- [ ] **End**: the last stop is the end point the NPS page describes for this hike.
- [ ] **Length**: the walk says 1.5 km; the NPS says 1.7 mi round-trip, 2,310 ft high. Same endpoints? Any gap explained (OSM shortens switchbacks)?
- [ ] **Stops**: every stop photo shows what its title says.
- [ ] **Seasons**: all four buttons work; `?season=` opens the right one; seasons with no own photo say they borrow another (counts above).
- [ ] **Camera**: scroll start to end once. The dot follows the trail, the camera is never inside rock, nothing spins on switchbacks.
      Screenshots: `cd pipeline/trail_kit && SEASON=winter SHOTS=0,0.5,1 node tools/screenshot_test.js santa_elena_canyon`.
- [ ] **Illustrative**: the page says the season map is illustrative (snow lines are assumptions); you agree the snow line looks plausible.
- [ ] **Hike page**: open `#/hike/santa-elena-canyon`; "Walk it in 3D" opens this walk on the season of the chosen quarter.
- [ ] **Size**: within the manifest budget (or an exemption is noted in walks/manifest.json).
- [ ] **Credits**: USGS, Terrain Tiles (Mapzen / AWS), OpenStreetMap and each photo's Commons credit are in the page's HTML (the sources strip and the photo credits are hidden on screen by `patch_walk_credits.py`).
