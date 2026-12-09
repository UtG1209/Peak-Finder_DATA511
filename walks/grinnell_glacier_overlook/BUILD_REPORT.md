# Walk build report: grinnell_glacier_overlook

- Hike: **Grinnell Glacier (Glacier National Park)** (`grinnell-glacier`)  ·  kit trail: `grinnell_glacier_overlook`  ·  mode: build
- Generated: 2026-12-08 16:45  ·  Python 3.13.5
- Reproduce: `python3 pipeline/walks/build_walk.py grinnell_glacier_overlook --hike-id grinnell-glacier`  ·  re-check only: `python3 pipeline/walks/build_walk.py --verify grinnell_glacier_overlook`

## What ran
| Step | Name | Result | Detail |
|---|---|---|---|
| A1 | Preflight | WARN | unreachable: Overpass (use the kit's browser fallback, README section 6) |
| A2 | Config check | PASS | 1s |
| B1 | OSM trail line | PASS | 0s |
| B2 | Elevation and imagery tiles | PASS | 0s |
| B3 | Route | PASS | 0s |
| B4 | Photos | PASS | 2s |
| B5 | Season overlays | PASS | 20s |
| B6 | Walk page | PASS | 0s |
| D1 | Copy into walks/ | PASS | copied pipeline/trail_kit/output/grinnell_glacier_overlook -> walks/grinnell_glacier_overlook/ |
| D1b | Optimize (lossless) | PASS | 13.4 MB -> 11.2 MB, worst quality score dem 1.0000, season 1.0000, photos 1.0000 |
| C1 | Structure | PASS | 5 referenced files exist, route has 837 points |
| C2 | Credits, seasons and navigation | PASS | credits, four seasons, back link and optional back/times parameters present |
| C3 | Route vs the hike | PASS | start near trailhead: 0 m from 'Grinnell Glacier Trailhead' (limit 300 m) |
| C3 | Route vs the hike | PASS | end near end point: 0 m from 'Grinnell Glacier Overlook (end of lane 2 walk route)' (limit 300 m) |
| C3 | Route vs the hike | PASS | length vs NPS: route 8.35 km vs NPS 8.05 km one way (ratio 1.04; OSM shortens switchbacks, 0.6 to 1.15 is normal) |
| C3 | Route vs the hike | PASS | highest point vs NPS: route 6,528 ft vs NPS 6,488 ft (1% apart) |
| C4 | Size budget | PASS | 11.2 MB in 257 files (budget 30 MB); largest season/winter/12/754/1411.webp 0.3 MB |
| C5 | Season photos | WARN | base photos 2; per season spring 0, summer 0, autumn 0, winter 0; no own photo in: spring, summer, autumn, winter |
| D2 | Manifest | PASS | walks/manifest.json lists 23 walks |
| D3 | Hike-page profile | PASS | profile.json: 837 points, 5 checkpoints, scale 0.963 |
| D5 | App tests | FAIL | app tests failed: read the output above |

## Numbers
| | |
|---|---|
| Route length (walk) | 8.35 km |
| NPS length / highest point | 10.0 mi round-trip, 6,488 ft high |
| Climb along the route | 907 m |
| Highest point on the route | 1990 m |
| Files / size | 257 files, 11.2 MB |
| Real photos | base 2; spring 0, summer 0, autumn 0, winter 0 |

## Cross-check by hand (tick each box, then commit this file)
Open the walk locally: `npm run dev` then http://localhost:5173/walks/grinnell_glacier_overlook/index.html?season=summer (also winter, spring, autumn).

- [ ] **Start**: the first stop is the NPS trailhead (name and photo agree).
- [ ] **End**: the last stop is the end point the NPS page describes for this hike.
- [ ] **Length**: the walk says 8.35 km; the NPS says 10.0 mi round-trip, 6,488 ft high. Same endpoints? Any gap explained (OSM shortens switchbacks)?
- [ ] **Stops**: every stop photo shows what its title says; every credit is visible and not covered by the profile strip.
- [ ] **Seasons**: all four buttons work; `?season=` opens the right one; seasons with no own photo say they borrow another (counts above).
- [ ] **Camera**: scroll start to end once. The dot follows the trail, the camera is never inside rock, nothing spins on switchbacks.
      Screenshots: `cd pipeline/trail_kit && SEASON=winter SHOTS=0,0.5,1 node tools/screenshot_test.js grinnell_glacier_overlook`.
- [ ] **Illustrative**: the page says the season map is illustrative (snow lines are assumptions); you agree the snow line looks plausible.
- [ ] **Hike page**: open `#/hike/grinnell-glacier`; "Walk it in 3D" opens this walk on the season of the chosen quarter.
- [ ] **Size**: within the manifest budget (or an exemption is noted in walks/manifest.json).
- [ ] **Credits**: USGS, Terrain Tiles (Mapzen / AWS), OpenStreetMap and each photo's Commons credit appear on the page.
