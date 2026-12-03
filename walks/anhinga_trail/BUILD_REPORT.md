# Walk build report: anhinga_trail

- Hike: **Anhinga Trail (Everglades National Park)** (`anhinga-trail`)  ·  kit trail: `anhinga_trail`  ·  mode: build
- Generated: 2026-12-02 15:41  ·  Python 3.15.2  ·  data fake: True
- Reproduce: `python3 pipeline/walks/build_walk.py anhinga_trail --hike-id anhinga-trail`  ·  re-check only: `python3 pipeline/walks/build_walk.py --verify anhinga_trail`

## What ran
| Step | Name | Result | Detail |
|---|---|---|---|
| A1 | Preflight | WARN | unreachable: Overpass (use the kit's browser fallback, README section 6) |
| A2 | Config check | PASS | 0s |
| B1 | OSM trail line | PASS | 0s |
| B2 | Elevation and imagery tiles | PASS | 0s |
| B3 | Route | PASS | 0s |
| B4 | Photos | PASS | 0s |
| B5 | Season overlays | PASS | 3s |
| B6 | Walk page | PASS | 0s |
| D1 | Copy into walks/ | PASS | copied pipeline/trail_kit/output/anhinga_trail -> walks/anhinga_trail/ |
| D1b | Optimize (lossless) | PASS | 1.8 MB -> 1.6 MB, worst quality score dem 1.0000, season 1.0000, photos 1.0000 |
| C1 | Structure | PASS | 6 referenced files exist, route has 49 points |
| C2 | Credits, seasons and navigation | PASS | credits, four seasons, back link and optional back/times parameters present |
| C3 | Route vs the hike | PASS | start near trailhead: 0 m from 'Anhinga Trailhead (Royal Palm Visitor Center)' (limit 3000 m) |
| C3 | Route vs the hike | PASS | end near end point: 0 m from 'Far end of the Anhinga Trail boardwalk' (limit 3000 m) |
| C3 | Route vs the hike | PASS | length vs NPS: route 0.47 km vs NPS 0.64 km one way (ratio 0.73; OSM shortens switchbacks, 0.6 to 1.15 is normal) |
| C3 | Route vs the hike | WARN | highest point vs NPS: route 3 ft vs NPS 5 ft (48% apart) |
| C4 | Size budget | PASS | 1.6 MB in 83 files (budget 30 MB); largest photos/destination.jpg 0.2 MB |
| C5 | Season photos | WARN | base photos 3; per season spring 0, summer 0, autumn 0, winter 0; no own photo in: spring, summer, autumn, winter |
| D2 | Manifest | PASS | walks/manifest.json lists 22 walks |
| D3 | Hike-page profile | PASS | profile.json: 49 points, 3 checkpoints, scale 1.37 |
| D4 | App data | PASS | regenerated app/public/data (featured and walk_path come from walks/manifest.json) |
| D5 | App tests | PASS | validate:data and app tests (incl. walks manifest checks) |

## Numbers
| | |
|---|---|
| Route length (walk) | 0.47 km |
| NPS length / highest point | 0.8 mi round-trip, 5 ft high |
| Climb along the route | 0 m |
| Highest point on the route | 1 m |
| Files / size | 83 files, 1.6 MB |
| Real photos | base 3; spring 0, summer 0, autumn 0, winter 0 |

## Cross-check by hand (tick each box, then commit this file)
Open the walk locally: `npm run dev` then http://localhost:5173/walks/anhinga_trail/index.html?season=summer (also winter, spring, autumn).

- [ ] **Start**: the first stop is the NPS trailhead (name and photo agree).
- [ ] **End**: the last stop is the end point the NPS page describes for this hike.
- [ ] **Length**: the walk says 0.47 km; the NPS says 0.8 mi round-trip, 5 ft high. Same endpoints? Any gap explained (OSM shortens switchbacks)?
- [ ] **Stops**: every stop photo shows what its title says; every credit is visible and not covered by the profile strip.
- [ ] **Seasons**: all four buttons work; `?season=` opens the right one; seasons with no own photo say they borrow another (counts above).
- [ ] **Camera**: scroll start to end once. The dot follows the trail, the camera is never inside rock, nothing spins on switchbacks.
      Screenshots: `cd pipeline/trail_kit && SEASON=winter SHOTS=0,0.5,1 node tools/screenshot_test.js anhinga_trail`.
- [ ] **Illustrative**: the page says the season map is illustrative (snow lines are assumptions); you agree the snow line looks plausible.
- [ ] **Hike page**: open `#/hike/anhinga-trail`; "Walk it in 3D" opens this walk on the season of the chosen quarter.
- [ ] **Size**: within the manifest budget (or an exemption is noted in walks/manifest.json).
- [ ] **Credits**: USGS, Terrain Tiles (Mapzen / AWS), OpenStreetMap and each photo's Commons credit appear on the page.
