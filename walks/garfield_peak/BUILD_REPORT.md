# Walk build report: garfield_peak

- Hike: **Garfield Peak (Crater Lake National Park)** (`garfield-peak`)  ·  kit trail: `garfield_peak`  ·  mode: build
- Generated: 2026-12-09 18:08  ·  Python 3.15.2
- Reproduce: `python3 pipeline/walks/build_walk.py garfield_peak --hike-id garfield-peak`  ·  re-check only: `python3 pipeline/walks/build_walk.py --verify garfield_peak`

## What ran
| Step | Name | Result | Detail |
|---|---|---|---|
| A1 | Preflight | WARN | unreachable: Overpass (use the kit's browser fallback, README section 6) |
| A2 | Config check | PASS | 0s |
| B1 | OSM trail line | PASS | 0s |
| B2 | Elevation and imagery tiles | PASS | 0s |
| B3 | Route | PASS | 1s |
| B4 | Photos | PASS | 0s |
| B5 | Season overlays | PASS | 37s |
| B6 | Walk page | PASS | 1s |
| D1 | Copy into walks/ | PASS | copied pipeline/trail_kit/output/garfield_peak -> walks/garfield_peak/ |
| D1b | Optimize (lossless) | PASS | 10.3 MB -> 8.4 MB, worst quality score dem 1.0000, season 1.0000, photos 1.0000 |
| C1 | Structure | PASS | 6 referenced files exist, route has 281 points |
| C2 | Credits, seasons and navigation | PASS | credits, four seasons, back link and optional back/times parameters present |
| C3 | Route vs the hike | PASS | start near trailhead: 0 m from 'Garfield Peak Trailhead (Rim Village)' (limit 300 m) |
| C3 | Route vs the hike | PASS | end near end point: 0 m from 'Garfield Peak' (limit 300 m) |
| C3 | Route vs the hike | PASS | length vs NPS: route 2.79 km vs NPS 2.90 km one way (ratio 0.96; OSM shortens switchbacks, 0.6 to 1.15 is normal) |
| C3 | Route vs the hike | PASS | highest point vs NPS: route 8,058 ft vs NPS 8,053 ft (0% apart) |
| C4 | Size budget | PASS | 8.4 MB in 167 files (budget 30 MB); largest season/spring/12/657/1507.webp 0.3 MB |
| C5 | Season photos | WARN | base photos 3; per season spring 0, summer 0, autumn 0, winter 0; no own photo in: spring, summer, autumn, winter |
| D2 | Manifest | PASS | walks/manifest.json lists 24 walks |
| D3 | Hike-page profile | PASS | profile.json: 281 points, 3 checkpoints, scale 1.038 |
| D5 | App tests | FAIL | app tests failed: read the output above |

## Numbers
| | |
|---|---|
| Route length (walk) | 2.79 km |
| NPS length / highest point | 3.6 mi round-trip, 8,053 ft high |
| Climb along the route | 390 m |
| Highest point on the route | 2456 m |
| Files / size | 167 files, 8.4 MB |
| Real photos | base 3; spring 0, summer 0, autumn 0, winter 0 |

## Cross-check by hand (tick each box, then commit this file)
Open the walk locally: `npm run dev` then http://localhost:5173/walks/garfield_peak/index.html?season=summer (also winter, spring, autumn).

- [ ] **Start**: the first stop is the NPS trailhead (name and photo agree).
- [ ] **End**: the last stop is the end point the NPS page describes for this hike.
- [ ] **Length**: the walk says 2.79 km; the NPS says 3.6 mi round-trip, 8,053 ft high. Same endpoints? Any gap explained (OSM shortens switchbacks)?
- [ ] **Stops**: every stop photo shows what its title says.
- [ ] **Seasons**: all four buttons work; `?season=` opens the right one; seasons with no own photo say they borrow another (counts above).
- [ ] **Camera**: scroll start to end once. The dot follows the trail, the camera is never inside rock, nothing spins on switchbacks.
      Screenshots: `cd pipeline/trail_kit && SEASON=winter SHOTS=0,0.5,1 node tools/screenshot_test.js garfield_peak`.
- [ ] **Illustrative**: the page says the season map is illustrative (snow lines are assumptions); you agree the snow line looks plausible.
- [ ] **Hike page**: open `#/hike/garfield-peak`; "Walk it in 3D" opens this walk on the season of the chosen quarter.
- [ ] **Size**: within the manifest budget (or an exemption is noted in walks/manifest.json).
- [ ] **Credits**: USGS, Terrain Tiles (Mapzen / AWS), OpenStreetMap and each photo's Commons credit are in the page's HTML (the sources strip and the photo credits are hidden on screen by `patch_walk_credits.py`).
