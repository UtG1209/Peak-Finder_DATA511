# Walk build report: mount_washburn

- Hike: **Mount Washburn via Dunraven Pass (Yellowstone National Park)** (`mount-washburn`)  ·  kit trail: `mount_washburn`  ·  mode: build
- Generated: 2026-12-08 16:42  ·  Python 3.15.2
- Reproduce: `python3 pipeline/walks/build_walk.py mount_washburn --hike-id mount-washburn`  ·  re-check only: `python3 pipeline/walks/build_walk.py --verify mount_washburn`

## What ran
| Step | Name | Result | Detail |
|---|---|---|---|
| A1 | Preflight | WARN | unreachable: Overpass (use the kit's browser fallback, README section 6) |
| A2 | Config check | PASS | 0s |
| B1 | OSM trail line | PASS | 0s |
| B2 | Elevation and imagery tiles | PASS | 5s |
| B3 | Route | PASS | 0s |
| B4 | Photos | PASS | 4s |
| B5 | Season overlays | PASS | 7s |
| B6 | Walk page | PASS | 0s |
| D1 | Copy into walks/ | PASS | copied pipeline/trail_kit/output/mount_washburn -> walks/mount_washburn/ |
| D1b | Optimize (lossless) | PASS | 8.4 MB -> 7.1 MB, worst quality score dem 1.0000, season 1.0000, photos 1.0000 |
| C1 | Structure | PASS | 8 referenced files exist, route has 564 points |
| C2 | Credits, seasons and navigation | PASS | credits, four seasons, back link and optional back/times parameters present |
| C3 | Route vs the hike | PASS | start near trailhead: 0 m from 'Dunraven Pass Trailhead' (limit 300 m) |
| C3 | Route vs the hike | PASS | end near end point: 13 m from 'Mount Washburn summit' (limit 300 m) |
| C3 | Route vs the hike | WARN | length vs NPS: route 5.63 km vs NPS 4.83 km one way (ratio 1.17; OSM shortens switchbacks, 0.6 to 1.15 is normal) |
| C3 | Route vs the hike | PASS | highest point vs NPS: route 10,260 ft vs NPS 10,250 ft (0% apart) |
| C4 | Size budget | PASS | 7.1 MB in 183 files (budget 30 MB); largest season/winter/12/790/1477.webp 0.3 MB |
| C5 | Season photos | WARN | base photos 5; per season spring 0, summer 0, autumn 0, winter 0; no own photo in: spring, summer, autumn, winter |
| D2 | Manifest | PASS | walks/manifest.json lists 23 walks |
| D3 | Hike-page profile | PASS | profile.json: 564 points, 4 checkpoints, scale 0.858 |
| D5 | App tests | FAIL | app tests failed: read the output above |

## Numbers
| | |
|---|---|
| Route length (walk) | 5.63 km |
| NPS length / highest point | 6.0 mi round-trip, 10,250 ft high |
| Climb along the route | 637 m |
| Highest point on the route | 3127 m |
| Files / size | 183 files, 7.1 MB |
| Real photos | base 5; spring 0, summer 0, autumn 0, winter 0 |

## Cross-check by hand (tick each box, then commit this file)
Open the walk locally: `npm run dev` then http://localhost:5173/walks/mount_washburn/index.html?season=summer (also winter, spring, autumn).

- [ ] **Start**: the first stop is the NPS trailhead (name and photo agree).
- [ ] **End**: the last stop is the end point the NPS page describes for this hike.
- [ ] **Length**: the walk says 5.63 km; the NPS says 6.0 mi round-trip, 10,250 ft high. Same endpoints? Any gap explained (OSM shortens switchbacks)?
- [ ] **Stops**: every stop photo shows what its title says; every credit is visible and not covered by the profile strip.
- [ ] **Seasons**: all four buttons work; `?season=` opens the right one; seasons with no own photo say they borrow another (counts above).
- [ ] **Camera**: scroll start to end once. The dot follows the trail, the camera is never inside rock, nothing spins on switchbacks.
      Screenshots: `cd pipeline/trail_kit && SEASON=winter SHOTS=0,0.5,1 node tools/screenshot_test.js mount_washburn`.
- [ ] **Illustrative**: the page says the season map is illustrative (snow lines are assumptions); you agree the snow line looks plausible.
- [ ] **Hike page**: open `#/hike/mount-washburn`; "Walk it in 3D" opens this walk on the season of the chosen quarter.
- [ ] **Size**: within the manifest budget (or an exemption is noted in walks/manifest.json).
- [ ] **Credits**: USGS, Terrain Tiles (Mapzen / AWS), OpenStreetMap and each photo's Commons credit appear on the page.
