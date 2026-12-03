# Follow-ups: changes still needed (2026-12-02)

What is left after the data became real (2026-12-02). Scope is the final 23 hikes (`docs/work/Old Plans/final-23/final_hikes.csv`).
Everything marked **Decision** needs the team's answer before work starts.

## Raised after looking at the running app

1. **Map pins are not visible when the app opens. Not a bug, but confusing. Decision.**
   - By design (CLAUDE.md section 2) the map is blurred until "Show hikes" is pressed, and the guide card sits over the middle of the map, so the blurred pins are mostly hidden behind it.
   - In `npm run dev` the map chunk is 1 MB unminified, so the map can take 10 s or more to appear; the production build is much faster.
   - Options: keep as is; move the guide card to a side so more pins show through the blur; or show the pins unblurred and keep only the card.

## Plan 4 changed a few lines in files Plans 1, 2 and 3 own (keep them when you merge)

Plan 4 made these small edits because removing the assumed price and the fake flag would otherwise break the pages. If you get a merge conflict there, keep your version and re-apply the line.
- **Plan 1, `models/cost.ts`:** the rental car line uses source `car` (was `assumed`) and its label drops ", assumed". Tests `models/cost.test.ts` and `lib/costWhatIf.test.ts` changed to match.
- **Plan 1, `screens/Hike/CostSection.tsx`:** the caption links `car` (rental car) and `mpg` (fuel economy); `meta.cost_sources.assumed` no longer exists.
- **Plan 1, `screens/Hike/useWalkReturn.ts`:** the `pageshow` handler calls `clearWalkReturn(window.sessionStorage)` when the page comes back from the back/forward cache (stops the cloud replay).
- **Plan 2, `screens/About/About.tsx`:** the "Work in progress" notice and its `StatusIcon` import are deleted (`meta.fake` left the schema). Still Plan 2's: `.about-notice` in `about.css` and the `--banner-*` tokens.
- **Plan 2, `App.tsx`, `components/FakeBanner.tsx`, `styles/base.css`:** the banner and `.fake-banner` are deleted (Plan 4 task 3).
- **Plan 2, `app/e2e/explore.spec.ts`:** only the test "with reduced motion the bubbles jump straight to the new size" changed (Plan 4 task 6).
- **Plan 3, `pipeline/walks/build_walk.py` and its test:** step D4 and the loose route tolerance are removed (Plan 4 task 4). In `docs/WALKS.md` delete row D4 (line 44), change "strict when data is real, loose while fake" (line 37) to "strict" and "(strict vs fake)" (line 59) to "(strict)".

## Accepted limits, how to show them on About is still open

The team accepted these as they are (2026-12-02). Nothing is stored in `meta.json` and About does not print them yet; how to show them is still to be decided.

- **C1, Cadillac North Ridge from Seattle has no airfare:** DOT Table 6 lists no Seattle to Bangor fare, so `fare_one_way` is 0 and that trip is drive-only (the DOT gap is named in the `fare` source line).
- **C3, drive distance and time are understated** for Navajo Loop (about 1.3 mi) and Clingmans Dome (about 7 mi): ORS cannot reach the final road, so `pipeline/catalogue/drive_points.csv` routes to the nearest reachable point. Hurricane Hill was cut from the 23.
- **C4, Moro Rock and General Sherman use the Lemon Cove weather station**, about 30 km away and about 6,000 ft lower, so their typical highs (102°F in July) are too warm: a foothills value, not a mountain one.
- **C5, Glacier closed months are missing** for Highline and Grinnell: NPS says only "closed for the season", with no typical dates. Zion Narrows has none either: NPS closes it when the river runs over 150 CFS, with no fixed dates.
- **C6, weak figures:** Fairy Falls, Alum Cave, Mount Washburn, Clingmans Dome and Longs Peak gains are net (summit minus trailhead, NPS gives none; Fairy Falls is a net 54 ft); Glacier Highline's max elevation (7,273 ft) is route-derived; Moro Rock's summit is the USGS 6,711 ft because the NPS trailhead page's "6,275 ft" is a digit swap of its own 2,050 m.

## Data gaps

- **Fees:** every day-hike fee was checked on the NPS pages on 2026-12-02 (notes in `pipeline/nps_fees.json`). The one-day Smokies parking tag ($5) is in the cost for Alum Cave and Clingmans Dome. Left out on purpose: the permit fees charged only when awarded (Angels Landing $3 per person, Half Dome $10 per person), and a weekly or annual Smokies tag. The Hike page labels the tag "Permit (per party)".
- **Profiles:** Cadillac North Ridge (scale 1.30) and Glacier Highline (scale 1.21) use a documented scale because the OSM route is far from the NPS length. Fairy Falls and Grinnell still start at the old walk start, not the new trailheads. Sources of every profile (2026-12-02): mount-washburn and grinnell-glacier are copies of their own walk's `profile.json`; anhinga-trail and zion-narrows have no walk and come from the trail kit (OSM route and Terrarium elevation, generic quarter-point checkpoints) through `pipeline/profiles.py`. All 23 files are in `data/processed/lane2/profiles/` and equal the app copies.
- **Advice cards:** 7 real cards; the Las Vegas fare card is hard-coded in `pipeline/advice.py`, not computed.

## Code and tests

- **Decision (team): 5 walks fail the walk check, so CI `walks` is red on the Plan 4 PR (#28).** `build_walk.py --verify-all` checks that each walk starts within 300 m of the hike's trailhead and ends within 300 m of its end point. While `meta.fake` was true the limit was 3 km and only a warning; Plan 4 task 4 kept only the strict rule, and the data is now real. Off: Mount Washburn start 1,204 m, Fairy Falls start 1,074 m, Grinnell start 874 m, Highline end 1,651 m (Granite Park Chalet), Delicate Arch end 448 m. Options: (a) keep 300 m but warn instead of fail, as before (about 2 lines in `build_walk.py` and a test); (b) a looser fixed limit, e.g. 2 km; (c) fix the trailheads, end points or routes of the 5 walks (with overflow O4).
- Labels "Start" and "Back" overlap under the daylight bar of the trail chart on short hikes (cosmetic).
- CI `pipeline` job: weather tests use committed fixtures (`pipeline/checks/fixtures/ghcn/`, Springdale only) so NOAA outages no longer fail CI. EPA and NPS tests still download their raw files on a cold cache.
- `pipeline/build.py` now takes closed months from `pipeline/catalogue/closed_months.csv` and copies `advice.json`. `pipeline/cost.py` builds every cost row from keyless sources (GSA and EIA spreadsheets, `pipeline/cost_inputs.json`); no key is needed. `pipeline/meta.py` merges `data/processed/lane2/cost_sources.json`.

## Walks

- Decision made: walks stay in this repo and on GitHub Pages (15 to 20 hikes fits under the 1 GB Pages limit at 30 MB each; build each walk once and never rebuild it, because git history keeps every version).
- All 23 hikes have a walk (Plan 3, Tier A, B and C, 2026-11-25; each 4 to 12 MB; Anhinga Trail 1.6 MB and The Narrows 8 MB were added 2026-12-02).
- Tier C walks (General Sherman, Moro Rock, Clingmans Dome, Emerald Lake, Longs Peak) were built from OSM trailheads that match Plan 1's final coordinates to within about 25 m; Plan 1's geo_facts.csv rows are the ones in use. The Clingmans Dome route is 1.02 km against NPS 0.8 km one way (ratio 1.26, a warning, because the OSM path starts at the south end of the lot). The Longs Peak route is 10.4 km against NPS 12.1 km (OSM does not map the Homestretch scramble). The Emerald Lake walk ends at the lakeshore, 125 m from the lake-centre end point.
- Walk photos: only summer photos are real for the new walks; the other seasons borrow one and the page says so. Cadillac and Alum Cave start photos are near the trailhead, not at it (the captions say so).
- Walk page: the Back button reads "Back toHalf Dome..." (missing space) on every walk, and the end label of the elevation strip overlaps the distance on short walks. Template fix for the design track.

## Keys

`.env` needs only `ORS_API_KEY` to re-run travel; cost needs no key (`EIA_API_KEY` is optional, `GSA_API_KEY` is not used; `docs/CREDENTIALS.md`). Raw caches are git-ignored; a clean machine re-downloads them (the DOT file is 32 MB).
