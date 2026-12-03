# Follow-ups: what is still open (2026-12-02)

All data is real (`meta.json` has `"fake": false`) and every price has a dated source. This file keeps only what is open or accepted as a limit.
Items marked **Decision** need the team's answer.

## Team decisions

1. **The walk check fails for 5 walks now that the data is real. Decision.**
   - `build_walk.py --verify-all` (CI job `walks`) uses its strict rule: a walk must start within 300 m of the hike's trailhead and end within 300 m of its end point. While the data was fake it only warned.
   - Failing: Mount Washburn starts 1,204 m from Dunraven Pass Trailhead, Fairy Falls 1,074 m from Fairy Falls Trailhead, Grinnell 874 m from Grinnell Glacier Trailhead; Highline ends 1,651 m from Granite Park Chalet, Delicate Arch 448 m from the arch.
   - The walks were built before the final coordinates and must not be rebuilt from new tiles. The CI `walks` job stays red until this is settled.
   - Options: record each offset with a reason in `walks/manifest.json` and warn for those only; leave it to Plan 3; or loosen the limit for every walk.
2. **Accepted limits on the About page. Decision.** Plan 4 task 2 asks for each accepted limit (below) to be one line in `meta.json` that About prints. That adds a field to `meta.json`, a data-shape change, so it waits for the team. Until then the limits are listed here only.
3. **Map pins hidden behind the guide card. Decision (Plan 2, A5).** The map is blurred until "Show hikes" is pressed and the card sits over the middle, so most pins are hidden. Options: keep; move the card aside; unblur the pins.
4. **Clutter. Decision.** `docs/design/` is git-ignored but `docs/design/hike-page/**` is tracked (pick one); `docs/reference/oct29-prototype.html` (2.8 MB); `docs/KICKOFF_PROMPT.md`; the one-off scripts `pipeline/walks/patch_legacy_navigation.py` and `pipeline/cut_to_final.py`.

## Accepted limits (data)

- **No fare: Cadillac North Ridge from Seattle, Q1.** DOT Table 6 has no Seattle to Bangor market, so the trip is drive-only (fare $0, the fare source says so). Team answer 2026-12-02.
- **Moro Rock and General Sherman weather** comes from the Lemon Cove station, about 30 km away and about 6,000 ft lower, so the typical high (102°F in July) is a foothills value. Team answer 2026-12-02: keep it with a caveat.
- **Closed months:** NPS gives no dates for Glacier (Highline, Grinnell: "closed for the season"), and the Narrows closes when the river runs over 150 CFS, so no closed months are recorded for these.
- **Weak figures:** net gains (summit minus trailhead) for Fairy Falls (54 ft), Alum Cave, Mount Washburn, Clingmans Dome and Longs Peak; the Highline top (7,273 ft) comes from the route; Moro Rock's summit is USGS (6,711 ft), because the NPS page's "6,275 ft" is a digit swap.
- **Profiles:** Cadillac North Ridge (scale 1.30) and Glacier Highline (1.21) use a documented scale because the OSM route is far from the NPS length. Fairy Falls and Grinnell start at the old walk start (overflow O4). All 23 hikes have a file in `data/processed/lane2/profiles`, the four newest built from their walks.
- **Rental car** is one national figure per quarter (mean of Avis and Hertz Americas revenue per day); the releases do not break out taxes and airport fees.
- **Not modelled:** optional boats (Many Glacier, Jenny Lake) and permit fees charged only when a permit is awarded (Angels Landing $3 a person, Half Dome $10 a person). The Smokies' $5 daily parking tag is the entry fee for the hike day; a longer stay may need the $15 weekly tag.

## Lines Plan 4 changed in other plans' files (owners, please check)

- **Plan 1:** `screens/Hike/CostSection.tsx` (fuel economy and rental car now link their own sources; the "team assumption" sentence is gone), `screens/Hike/useWalkReturn.ts` (clears the saved scroll entry when the page comes back from the back/forward cache, so the reverse clouds never replay later).
- **Plan 2:** `screens/About/About.tsx` and `about.css` (the "Work in progress" notice), `base.css` (`.fake-banner`), a comment in `view3d/scene.ts` (40 to 23 hikes), the reduced-motion bubble test in `e2e/explore.spec.ts` (waits on the marker sizes, not a fixed time). The `--banner-*` tokens in `tokens.css` and their line in `lib/contrast.test.ts` are now unused and can go.
- **Plan 3:** `pipeline/walks/build_walk.py` lost step D4 (fake data) and the loose tolerance; `test_build_walk.py` follows. Please drop the D4 row from `docs/WALKS.md` (line 44).

## Other open items

- Stop photos on the trail chart: 66 stops of the priority hikes have none (overflow O1); the page says so in words.
- Labels "Start" and "Back" overlap under the daylight bar of the trail chart on short hikes (cosmetic).
- Walk photos: only summer photos are real for the newer walks; other seasons borrow one and the page says so. Cadillac and Alum Cave start photos are near the trailhead, not at it (the captions say so).
- Walk routes: Clingmans Dome 1.02 km against NPS 0.8 km one way (the OSM path starts at the south end of the lot); Longs Peak 10.4 km against NPS 12.1 km (OSM does not map the Homestretch); the Emerald Lake walk ends at the lakeshore, 125 m from the lake-centre end point.
- CI `pipeline` job: EPA and NPS tests download their raw files on a cold cache; weather tests use committed fixtures.

## Keys

Only travel routing needs a key (`ORS_API_KEY` in `.env`, `docs/CREDENTIALS.md`); `NPS_API_KEY` is optional. The cost build needs none. Raw caches are git-ignored; a clean machine re-downloads them (the DOT file is 32 MB).
