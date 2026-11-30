# Plan 2: Travel, cost and profiles for the final 23

**Language:** Python. **Keys:** `ORS_API_KEY`, `EIA_API_KEY`, `GSA_API_KEY` in `.env` (`docs/CREDENTIALS.md`); DOT needs none. **Read first:** `README.md` here, `../lane-2-travel-cost-walks.md`, `pipeline/lane2_common.py`.
**You own:** `pipeline/travel.py`, `cost.py`, `profiles.py`, `lane2_common.py`, `nps_fees.json`, `test_lane2.py`, `pipeline/catalogue/drive_points.csv`, `loop_waypoints.csv`, `app/public/data/travel.json`, `cost.json`, `profiles/` (by running the scripts).
**Do not touch:** `hikes.json` fields (Plan 1), `app/src`, `walks/` (Plan 3).
**Wait for:** Plan 1 step 1 (the list and the cut). Real trailheads for the new hikes (Plan 1 step 2) come first for the best result; you can start with the ones that already have them.
**Working branch:** use the existing `lane2` branch as requested; do not create or switch to a `final23/plan-2-*` branch for this task.

## Build status
Plan 1's sourced hike fields and Plan 3's built walks are now integrated on `lane2`. Travel, costs and profiles have been regenerated for all 23 from those inputs. For profile consistency, use the built walk profile whenever a hike has a `walk_path`; only Anhinga Trail and Zion Narrows currently need trail-kit profiles. Rebuild all three datasets again if Plan 1 changes hike coordinates or route facts.

## Which hikes
Real already (do not redo): the 15 priority hikes, except the gaps in step 4. Needs the full treatment: `general-sherman-tree, moro-rock, clingmans-dome, anhinga-trail, emerald-lake, zion-narrows, longs-peak, mount-washburn`.
Put those 8 ids in a CSV with an `id` column (for example `data/processed/lane2/new8.csv`) and use the `--only` flags below.

## Step 1: travel for the 8
`python3 pipeline/travel.py --help`, then run it for the 8 (10 cities each, so 80 rows) with `--only <csv>` so other travel rows are preserved. ORS drive time and distance from each home city; nearest airport that has a DOT fare; `default_mode` is whichever is shorter door to trailhead. Where ORS cannot reach the last road (Longs Peak trailhead, Zion Narrows Temple of Sinawava shuttle), add the point to `drive_points.csv` and note it. For Navajo Loop and Clingmans Dome, keep the current network-routed estimate and disclose the omitted final access-road distance/time rather than guessing. Never edit `travel.json` by hand.

## Step 2: cost for the 8
`python3 pipeline/cost.py --only <csv>` runs the full GSA and EIA build for those ids and keeps every other hike's rows. 8 hikes x 10 cities x 4 quarters = 320 rows.
- Fees: add each park to `nps_fees.json` with a source note: Sequoia and Kings Canyon (General Sherman, Moro Rock), Great Smoky Mountains (Clingmans Dome), Everglades, Rocky Mountain (Emerald Lake, Longs Peak, with timed entry), Zion (Narrows: the Narrows top-down needs a wilderness permit; the bottom-up day hike needs none), Yellowstone (Washburn). Unknown fees stay marked `UNVERIFIED`, never guessed.
- GSA lodging varies by month at only 18 of 51 parks; elsewhere flat. Keep the sourcing note.
- Fix the placeholder fares: Alum Cave from ATL (nobody flies ATL to ATL: choose the nearest real airport pair, for example ATL to TYS or AVL, if DOT lists it, or drive only), Seattle to Bangor Q1 (Acadia). If DOT has no row, state "no fare, drive only" in the cost source note and let `default_mode` be drive.

## Step 3: profiles for the 8
`python3 pipeline/profiles.py --only <csv>`. `profile_from_walk` builds profiles from the embedded route for every hike with a built walk, keeping the hike profile in sync with the walk page. Only hikes without a built walk use the trail kit (OSM plus AWS Terrarium tiles; a sandbox may block those hosts, run on a laptop). Use `--from-kit <csv>` only when deliberately replacing a walk-derived profile and its matching walk route is updated too.
- Check `osm_length_m` against NPS: more than 15% off means keep the NPS figure and set `scale` (documented, like Cadillac and Highline).
- Anhinga, General Sherman and Moro Rock are short; Zion Narrows has almost no gain (it is a river), so check the checkpoint model does not give silly times and note it on About if it does.
- Checkpoints: named landmarks from the NPS page, else every quarter of the distance plus the summit or turnaround. `dist_m` is in OSM metres, before scaling.
- Stop photos: a real Commons photo per stop where one exists (public domain, CC0, CC BY, CC BY-SA, with credit), otherwise leave none: the page says "No photo for this stop". No new `.svg` placeholders.
- Fairy Falls and Grinnell now use the Plan 3 walk routes built from the corrected hike starts; their hike profiles must match those embedded routes.

## Step 4: close the known gaps for the kept 15
From `../follow-ups.md`, only those that touch the 23: Hurricane Hill is cut. Keep the routed drive estimates for Navajo Loop and Clingmans Dome and disclose the omitted access-road segments on About. Delicate Arch timed entry and Glacier vehicle reservations are not required in 2026, so keep their reservation fee at $0 with that source note. Great Smoky Mountains has no entrance fee; record its $5 daily / $15 weekly / $40 annual parking tags separately and disclose that the current cost model excludes them. Keep the Angels Landing and Half Dome application fees; do not model their award-only per-person fees, and disclose that exclusion in the fee source detail and About. Cut hikes' gaps are dropped, not fixed.

## Step 5: sources and tests
- `python3 pipeline/meta.py` merges `cost_sources`; no source says "(fake)".
- `pipeline/test_lane2.py` known answers: SEA to LAS Q3 2025 fare $169.78; Springdale lodging $110 in July and October; Angels Landing scale about 1.31.
- Contract: every hike has 10 travel rows, 40 cost rows, one profile with a valid scale; no travel row uses its home airport as the destination; a zero airfare is allowed only when DOT has no market value and the trip defaults to drive. `npm run validate:data`, `pytest pipeline`, `npm run check`.

## Integration checklist (tick in the running app)
- [x] Explore: pick a home city; "Max travel time" slider enables; every hike has a travel value; hover card shows door-to-trailhead time and a typical cost.
- [x] Hike page cost graph: four quarterly bars, cheapest and best quarter labelled, party size, nights and fly or drive controls change the numbers, segment popover shows line items and sources from `meta.json`, "Typical, from past data. Not a price quote." visible.
- [x] Trail chart: scrubber, checkpoint stepping with Back and Forward, arrow keys, start-time input, daylight band with the "not before dark" warning, stop photo or the "No photo for this stop" message.
- [x] No hike shows a fare from the home city's own airport. No cost row has a `null`.

## Acceptance
`cost.json` has 920 rows; `travel.json` 230; 23 profiles; no `placeholder` fare except where the source note says drive only; about page cost section lists the real sources.

## Integration findings
- Data generation and automated checks pass: 230 travel rows, 920 cost rows, and 23 profiles. The Plan 2 verifier, data validation, all pipeline tests, app checks, and browser suite passed.
- The five-hike comparison found the model runs short on Longs Peak (8 h 19 min vs NPS 10–15 h), Skyline (2 h 33 min vs 4.5 h), and Ryan Mountain (1 h 32 min vs 2–3 h). Zion Narrows (4 h 45 min vs 1–8 h) and Angels Landing (4 h 34 min vs around 4 h) are within the selected plausibility bands. No single global correction satisfies all five; About now records the comparison and warns hikers to use NPS guidance, especially for Longs Peak.
- Anhinga's flat-profile tick values are expanded to a readable elevation range and deduplicated; a regression test confirms stable ticks. A trail stop without its own photo now says "No photo for this stop" instead of reusing the hike photo.
- Short-hike timing sanity check: Anhinga is about 1 h 25 min, General Sherman 31 min, and Moro Rock 28 min. These are not obviously silly for their short routes; Anhinga's NPS page gives no duration estimate.
- Manual checks covered Explore travel and hover-card values, cost controls and fare/lodging/gas/fee source details, and trail controls on Longs Peak, Zion Narrows, Anhinga, Skyline, and Ryan Mountain. No console errors were observed. Fresh independent reviews confirmed the Plan 2 verifier, data validation, pipeline tests, app checks, SEA/DEN/ATL coverage, and key browser states; the root's escalated browser suite passed 98 tests (21 visual screenshot cases are skipped by the suite).

## Final goal and agent verification (do this last, it closes the plan)
**Goal:** every one of the 23 has real travel, cost and profile data and the hike page cost graph and trail chart run on it.

Done only when a fresh verifier agent, started in the repo root with no memory of your work, confirms every line. Give it this prompt:
> Read CLAUDE.md and docs/work/final-23/README.md and plan-2-*.md. Do not trust the author's claims. Run `git pull`, `npm run setup`, `node scripts/verify-final-23.mjs --plan 2` and `npm run check`. Then open the app (`npm run dev`), go through every "Integration checklist" box and every line below, and report PASS or FAIL for each with the evidence (command output, a screenshot, or the exact URL and what you saw). Any FAIL, any console error, any "undefined", any placeholder text or image is a FAIL. Do not fix anything; report only.

The author pastes the verifier's report into the PR description. The PR is not merged with a FAIL in it.
- [x] `node scripts/verify-final-23.mjs --plan 2` prints only PASS.
- [x] For three home cities (SEA, DEN, ATL) and all 23 hikes, no travel time or cost is missing, zero, or from a city's own airport (script it in a throwaway Node check against `travel.json` and `cost.json`).
- [x] Known answers still hold (`pytest pipeline/test_lane2.py`): SEA to LAS Q3 2025 $169.78, Springdale $110 July and October.
- [x] On five hike pages (include Longs Peak, Zion Narrows and Anhinga): the scrubber, Back and Forward buttons, start time and daylight band work; NPS time deviations are reported in About.
- [x] Cost popover shows a real source for fare, lodging, gas and fees, and the words "Typical, from past data. Not a price quote."
