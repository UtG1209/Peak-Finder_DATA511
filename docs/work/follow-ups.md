# Follow-ups: what is still open (2026-12-02)

All data is real (`meta.json` has `"fake": false`) and every price has a dated source. This file keeps only what is open or accepted as a limit.
Items marked **Decision** need the team's answer.

## Team decisions

1. **Walk rebuilds. Done 2026-12-08.** Mount Washburn (Dunraven Pass route), Fairy Falls, Grinnell and Highline were rebuilt from new tiles with approval; no manifest offsets remain and Highline ends at Granite Park Chalet. Remaining limits: the Mount Washburn route is 1.17x the NPS length (`--verify-all` WARN), and some season photos are borrowed from other walks.
2. **Accepted limits on the About page. Decided 2026-12-03.** Written as text in About (no `meta.json` field, so no data-shape change).
3. **Map pins hidden behind the guide card. Decided 2026-12-03 (Plan 2, A5).** The card sits to the right on desktop; the blur stays.
4. **Clutter. Done 2026-12-03.** `docs/design/` is untracked and ignored; `docs/reference/oct29-prototype.html`, `docs/KICKOFF_PROMPT.md`, `pipeline/walks/patch_legacy_navigation.py` and `pipeline/cut_to_final.py` are deleted.

## Accepted limits (data)

- **Old Rag and Garfield Peak weather** come from stations below the summit: Sperryville (10.9 km, about 2,500 ft lower than the 3,258 ft high point) and Crater Lake NPS headquarters (1.5 km, about 1,570 ft lower). Kept with a caveat on About, like Sequoia.
- **Moro Rock and General Sherman weather** comes from the Lemon Cove station, about 30 km away and about 6,000 ft lower, so the typical high (102°F in July) is a foothills value. Team answer 2026-12-02: keep it with a caveat.
- **Closed months:** NPS gives no dates for Glacier (Highline, Grinnell: "closed for the season"), and the Narrows closes when the river runs over 150 CFS, so no closed months are recorded for these.
- **Weak figures:** net gains (summit minus trailhead) for Fairy Falls (54 ft), Alum Cave, Mount Washburn, Clingmans Dome and Longs Peak; the Highline top (7,273 ft) comes from the route; Moro Rock's summit is USGS (6,711 ft), because the NPS page's "6,275 ft" is a digit swap.
- **Profiles:** Glacier Highline (scale 1.21) uses a documented scale because the OSM route is far from the NPS length. All 24 hikes have a file in `data/processed/lane2/profiles`, the four newest built from their walks.
- **Rental car** is one national figure per quarter (mean of Avis and Hertz Americas revenue per day); the releases do not break out taxes and airport fees.
- **Not modelled:** optional boats (Many Glacier, Jenny Lake) and permit fees charged only when a permit is awarded (Angels Landing $3 a person, Half Dome $10 a person). The Smokies' $5 daily parking tag is the entry fee for the hike day; a longer stay may need the $15 weekly tag.

## Lines Plan 4 changed in other plans' files (owners, please check)

- **Plan 1:** `screens/Hike/CostSection.tsx` (fuel economy and rental car now link their own sources; the "team assumption" sentence is gone), `screens/Hike/useWalkReturn.ts` (clears the saved scroll entry when the page comes back from the back/forward cache, so the reverse clouds never replay later).
- **Plan 2:** `screens/About/About.tsx` and `about.css` (the "Work in progress" notice), `base.css` (`.fake-banner`), a comment in `view3d/scene.ts` (40 to 23 hikes), the reduced-motion bubble test in `e2e/explore.spec.ts` (waits on the marker sizes, not a fixed time). The `--banner-*` tokens in `tokens.css` and their line in `lib/contrast.test.ts` are now unused and can go.
- **Plan 3:** `pipeline/walks/build_walk.py` lost step D4 (fake data) and the loose tolerance; `test_build_walk.py` follows. Please drop the D4 row from `docs/WALKS.md` (line 44).

## Other open items

- Trail times are walking pace from slope only (Tobler). For Old Rag NPS gives 7 h 30 min because of the rock scramble, far above the app's time, so the app time is a lower bound (said on About; no correction factor).
- Old Rag from Washington DC (DCA) shows airport JFK with a "Flying via JFK takes longer" line (older behaviour, not fixed).
- `TrailSection.tsx` calls the far end of every out-and-back hike "the summit", wrong for Santa Elena Canyon (older behaviour, not fixed).
- Stop photos on the trail chart: 66 stops of the priority hikes have none (overflow O1); the page says so in words.
- Labels "Start" and "Back" overlap under the daylight bar of the trail chart on short hikes (cosmetic).
- Walk photos: only summer photos are real for the newer walks; other seasons borrow one and the page says so. Alum Cave start photos are near the trailhead, not at it (the captions say so).
- Walk routes: Clingmans Dome 1.02 km against NPS 0.8 km one way (the OSM path starts at the south end of the lot); Longs Peak 10.4 km against NPS 12.1 km (OSM does not map the Homestretch); the Emerald Lake walk ends at the lakeshore, 125 m from the lake-centre end point.
- CI `pipeline` job: EPA and NPS tests download their raw files on a cold cache; weather tests use committed fixtures.

## Keys

Only travel routing needs a key (`ORS_API_KEY` in `.env`, `docs/CREDENTIALS.md`); `NPS_API_KEY` is optional. The cost build needs none. Raw caches are git-ignored; a clean machine re-downloads them (the DOT file is 32 MB).
