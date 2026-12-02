# Follow-ups: changes still needed (2026-11-24)

What is left after the data became real (2026-12-02). Scope is the final 23 hikes (`docs/work/Old Plans/final-23/final_hikes.csv`).
Everything marked **Decision** needs the team's answer before work starts.

## Raised after looking at the running app

1. **Map pins are not visible when the app opens. Not a bug, but confusing. Decision.**
   - By design (CLAUDE.md section 2) the map is blurred until "Show hikes" is pressed, and the guide card sits over the middle of the map, so the blurred pins are mostly hidden behind it.
   - In `npm run dev` the map chunk is 1 MB unminified, so the map can take 10 s or more to appear; the production build is much faster.
   - Options: keep as is; move the guide card to a side so more pins show through the blur; or show the pins unblurred and keep only the card.

## Data gaps

- **Fares:** after the 2026-11-30 data update one cost row has no DOT fare (Cadillac North Ridge from Seattle; drive-only). DOT Table 6 only lists busy markets.
- **Drive distance and time are understated** for Navajo Loop (about 1.3 mi), Hurricane Hill (about 17 mi) and Clingmans Dome (about 7 mi): ORS cannot reach the final road, so `pipeline/catalogue/drive_points.csv` routes to the nearest reachable point. Add a sourced extra distance, or accept and say so on About.
- **Glacier closed months:** NPS says only "closed for the season", no typical dates, so none are recorded (Highline, Grinnell).
- **Weak figures:**
  - Fairy Falls gain is a net 54 ft (NPS gives none).
  - Alum Cave gain is net.
  - Glacier Highline max elevation (7,273 ft) is route-derived.
  - Mount Washburn, Clingmans Dome and Longs Peak gains are net USGS differences, summit minus trailhead (NPS gives none).
  - Moro Rock summit is USGS (6,711 ft): the NPS trailhead page's "6,275 ft" is a digit swap of its own 2,050 m.
  - Moro Rock and General Sherman use the Lemon Cove station, about 30 km away and about 6,000 ft lower, so the typical high (102°F in July) is a foothills value. **Decision.**
  - Zion Narrows has no closed months: NPS closes it when the river runs over 150 CFS, with no fixed dates.
- **Fees:** the five fees marked UNVERIFIED were checked on the NPS pages on 2026-12-02 (all $0 day-hike permit; notes in `pipeline/nps_fees.json`). Not in the cost: the Smokies parking tag ($5 a day) and the permit extras charged only when awarded (Angels Landing $3 per person, Half Dome $10 per person).
- **Profiles:** Cadillac North Ridge (scale 1.30) and Glacier Highline (scale 1.21) use a documented scale because the OSM route is far from the NPS length. Fairy Falls and Grinnell still start at the old walk start, not the new trailheads.
- **Advice cards:** 7 real cards; the Las Vegas fare card is hard-coded in `pipeline/advice.py`, not computed.

## Code and tests

- Labels "Start" and "Back" overlap under the daylight bar of the trail chart on short hikes (cosmetic).
- The e2e test "with reduced motion the bubbles jump straight to the new size" is timing-sensitive: it passes alone and sometimes fails in the full run.
- The cloud transition's reverse plays on browser Back and when the walk's own Back button returns; an unused saved scroll entry (2 h) can replay it once if a hike is reopened without a walk. Minor.
- CI `pipeline` job: weather tests use committed fixtures (`pipeline/checks/fixtures/ghcn/`, Springdale only) so NOAA outages no longer fail CI. EPA and NPS tests still download their raw files on a cold cache.
- `pipeline/build.py` now takes closed months from `pipeline/catalogue/closed_months.csv` and copies `advice.json`. `pipeline/cost.py` builds every cost row from keyless sources (GSA and EIA spreadsheets, `pipeline/cost_inputs.json`); no key is needed. `pipeline/meta.py` merges `data/processed/lane2/cost_sources.json`.

## Walks

- Decision made: walks stay in this repo and on GitHub Pages (15 to 20 hikes fits under the 1 GB Pages limit at 30 MB each; build each walk once and never rebuild it, because git history keeps every version).
- 21 of the final 23 hikes have a walk (Plan 3, Tier A, B and C, 2026-11-25; each 4 to 12 MB). Anhinga and Zion Narrows get none on purpose.
- Tier C walks (General Sherman, Moro Rock, Clingmans Dome, Emerald Lake, Longs Peak) were built from OSM trailheads that match Plan 1's final coordinates to within about 25 m; Plan 1's geo_facts.csv rows are the ones in use. The Clingmans Dome route is 1.02 km against NPS 0.8 km one way (ratio 1.26, a warning, because the OSM path starts at the south end of the lot). The Longs Peak route is 10.4 km against NPS 12.1 km (OSM does not map the Homestretch scramble). The Emerald Lake walk ends at the lakeshore, 125 m from the lake-centre end point.
- Walk photos: only summer photos are real for the new walks; the other seasons borrow one and the page says so. Cadillac and Alum Cave start photos are near the trailhead, not at it (the captions say so).
- Walk page: the Back button reads "Back toHalf Dome..." (missing space) on every walk, and the end label of the elevation strip overlaps the distance on short walks. Template fix for the design track.

## Keys

`.env` needs `ORS_API_KEY`, `EIA_API_KEY`, `GSA_API_KEY` (and optionally `NPS_API_KEY`) to re-run travel and cost (`docs/CREDENTIALS.md`). Raw caches are git-ignored; a clean machine re-downloads them (the DOT file is 32 MB).
