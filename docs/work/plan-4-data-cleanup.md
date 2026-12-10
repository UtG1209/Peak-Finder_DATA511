# Plan 4: real prices, data decisions, flip the fake flag, cleanup

> Note 2026-12-09: Anhinga Trail and Cadillac North Ridge were removed from the app; mentions of them below are historical.

**Estimate: 25 hours** (task 7 is done by the user with the team at their meeting; the dead-code part moved to plan 5). Language: Python, a little TypeScript. Keys: `ORS_API_KEY`, `EIA_API_KEY`, `GSA_API_KEY` (`.env`, never printed or committed; `docs/CREDENTIALS.md`). Spec: `whats-left.md` sections C and D.
**You own:** `pipeline/**` (except `pipeline/walks/`), `app/public/data/**` (only through the pipeline, never by hand), `data/processed/**`, `scripts/**` except the walks budget part, `.github/`, `Makefile`, root `package.json`, `app/package.json`, `docs/*.md` except `WALKS.md` and `WALK_CLIPS.md`, `docs/work/follow-ups.md`, CLAUDE.md sections 0, 4, 6, 7 and 9, dead code in `app/src/lib/` and `app/src/models/`.
**Do not touch:** Hike, Explore and About screens, their CSS, `walks/`.
**Waits:** the decisions in `whats-left.md` section G (1 to 5). Task 1 needs none: start there, it unblocks Plans 1 and 2.
**Branch:** `plan-4/data-cleanup`.

## Task 1: every price is real (8 h; first, others wait for it)
The user's rule (2026-11-30): no mock values. Today the assumptions are rental car $60 a day, 25 mpg, a $68 meal fallback, and gas priced only for the home city's region. No data shape changes (CLAUDE.md section 4 stays): the values change, and `meta.cost_sources` gets a source line per input.
- [ ] **Rental car:** find a real, dated, public source for the average daily rental rate (and taxes and fees) by region or airport; candidates to evaluate and document: the car-rental index of the U.S. Bureau of Labor Statistics CPI, Bureau of Transportation Statistics rental data, industry revenue-per-day reports; reject anything that needs scraping a booking site (against the data rules). Set `car_per_day` from the source per city and quarter. If no free public source gives a per-city figure, use the best national figure for the quarter, label it that way in `cost_sources`, and show it on About; never a round invented number.
- [ ] **Fuel economy:** replace 25 mpg with the EPA fleet average (EPA Automotive Trends Report or fueleconomy.gov), with year and link in `cost_sources`.
- [ ] **Gas:** price both ends of the drive: the home city's PADD region and the park state's region from EIA (state-level series where EIA publishes them), averaged by distance share or the simple mean of the two (decide, document, test). Keep weekly regular gasoline, mean of the latest 52 weeks.
- [ ] **Drive time and speed:** `travel.json` already has ORS `drive_hr` and `drive_mi`. Confirm both are real routed values for every hike and city, record the implied average speed range in a test (should be between about 35 and 70 mph; flag outliers such as the three understated routes in task 2), and make sure the cost model uses `drive_mi`, `mpg` and gas price exactly as CLAUDE.md section 5 says. Plan 1 shows distance, hours and the average speed in the cost section.
- [ ] **Meals and lodging:** GSA is real; remove the $68 fallback by using the state or federal default M&IE from GSA when a locality is missing, with the source named.
- [ ] **Fees:** verify the five fees marked UNVERIFIED in `pipeline/nps_fees.json` (Grinnell Glacier, Mesa Arch, Alum Cave to Mount LeConte, Inspiration Point, Ryan Mountain) from the NPS page of each park, with the date; add the awarded-only extras (Angels Landing $3 pp, Half Dome $10) as a labelled line or document why not.
- [ ] Test first (`pipeline/test_lane2.py`): no cost row contains a value equal to a known assumption constant without a matching source line; every cost source has `label`, `detail`, a URL and an as-of date; `car_per_day`, `mpg` and `gas_per_gal` fall within plausible bounds per city.
- [ ] Verify: `python3 -m pytest pipeline`, `npm run validate:data`, `node scripts/verify-final-23.mjs --plan 2`, and `meta.cost_sources.assumed` no longer exists.

## Task 2: the remaining data decisions (4 h)
- [ ] Apply the team's answers to section G of `whats-left.md`: the one zero-fare row, Cadillac North Ridge from Seattle (C1), drive distance for Navajo Loop and Clingmans Dome (C3), Moro Rock and General Sherman station (C4), glacier closed months and weak figures as accepted limits (C5, C6), sources for the four hikes without a `data/processed/lane2/profiles` file (C7).
- [ ] Each accepted limit is one line of text on the About page (decided 2026-12-03, no `meta.json` shape change); each fixed one gets a pipeline test.
- [ ] Verify: `verify-final-23.mjs` all plan 1 and plan 2 checks PASS; `docs/work/follow-ups.md` loses every item that is done and keeps only what is accepted or open.

## Task 3: flip `meta.fake` and fix the wording (3 h)
- [ ] `pipeline/meta.py` writes `"fake": false` (not by hand); update `pipeline/checks/test_meta.py` (it pins `True`); remove the `fake` field from `schema.ts` and the always-true test in `data-contract.test.ts:101`; `scripts/check-claude-md.mjs` stops requiring the phrase "runs end to end on **fake data**".
- [ ] Delete `FakeBanner.tsx`, its use in `App.tsx`, and `.fake-banner` in `base.css` (coordinate with Plan 2, who removes the About notice in the same merge window).
- [ ] Rewrite CLAUDE.md "State of the repo" (lines 10 and 36 say "Still fake" and point at `make_fake_data.py`), section 9 lines about fake data, and the README line "runs on fake data" plus the broken `CONTRIBUTING.md` link.
- [ ] Verify: `node scripts/verify-final-23.mjs` prints only PASS (25 of 25); `npm run check` green.

## Task 4: retire the fake-data generator (2.5 h)
- [ ] Delete `scripts/make_fake_data.py`, the `fake-data` script in `package.json`, the `Makefile` target, the CI step "Fake data is reproducible" (`ci.yml:52-55`), the `fake_notice` key, `docs/SETUP.md` mentions and the repo-layout line in CLAUDE.md. In `pipeline/walks/build_walk.py` remove step D4 and the loose-versus-strict route tolerance tied to `meta.fake` (keep the strict one); update `test_build_walk.py:100-110`. Tell Plan 3 which lines to remove from `docs/WALKS.md`.
- [ ] Verify: `grep -rn make_fake_data` finds nothing outside archived docs; `python3 -m pytest pipeline`, `npm run check`, CI green.

## Task 5: dead code, dependencies, stale text (3.5 h)
- [ ] Dead exports (`applyDifficultyVars`, `hexToRgba`, `walkAssetUrl`, `defaultMode`, `DIFFICULTY_COLORS`, `beforeDark`) moved to Plan 5 task 2. (`costParts.ts` helpers and `hike.css` rules belong to Plan 1; `HikeCard.tsx` to Plan 2.)
- [ ] Remove `us-atlas` from `app/package.json`; try removing `@emnapi/*` and confirm `npm ci` and `npm run build` still pass.
- [ ] Fix stale text: "40 hikes" in `pipeline/daylight.py:23` and `pipeline/travel.py:30`; docs that still say lane briefs or 38 and 40 hikes; dead doc references (`FINAL_REPORT.md` as a not-yet-existing file is fine in the plans, but `hikes_seed.csv`, `new8.csv`, `all-hikes.spec.ts`, `app/src/screens/Hike/view3d/` are wrong); `ci.yml` comments ("Placeholder for lanes 1 and 2", the walks size).
- [ ] Verify: `npm run check`, `npm run docs:check`, `git grep` of each removed symbol returns nothing.

## Task 6: clutter, tests (3 h)
- Done 2026-12-03: `docs/design/` untracked and ignored; the old prototype, kickoff prompt and two one-off scripts deleted.
- [ ] Commit the deletion of root `errors.md` (a duplicate of `docs/ERRORS.md`); `graphify-out/cache/` and its dot files are already ignored (the report, `graph.html`, `graph.json` and `docs/img/repo-graph.svg` are committed for the README; rebuild with `/graphify . --update` then `python3 scripts/graph_areas.py`); settle `docs/design/` (the ignore rule and the tracked `docs/design/hike-page/**` disagree: pick one per section G); decide `docs/reference/oct29-prototype.html` (2.8 MB), `docs/KICKOFF_PROMPT.md`, `pipeline/walks/patch_legacy_navigation.py`, `pipeline/cut_to_final.py`.
- [ ] Fix the flaky e2e "with reduced motion the bubbles jump straight to the new size" (`explore.spec.ts:213`): wait on the state (the marker radius attribute), not time; edit only that test (Plan 2 owns the rest of the file). Clear the saved cloud-scroll entry on mount (`lib/walkReturn.ts`) so a hike reopened without a walk does not replay the transition once.
- [ ] Verify: the e2e test passes ten runs in a row (`--repeat-each=10`); `git status` clean of strays.

## Task 7: README (a first full rewrite was done on 2026-11-30; this task is the team review and keeping it true)
The README was rewritten for a stranger who opens the repo. At the team meeting read it together, fix what is wrong, and re-check it after each plan merges. It must have:
- [ ] What Peak Finder is in three sentences (Where, When, How much; 23 hikes; free past data; no forecasts), the live link, a screenshot or the hero clip poster of the Hike page.
- [ ] **The repo map as a cluster graph.** Embed `docs/img/repo-graph.svg` (made by graphify from the code and docs; community names are plain words such as "Match and cost models", "Hike page", "Explore map", "Data pipeline", "3D walks") and link `graphify-out/GRAPH_REPORT.md` and `graph.html` if the team commits them. Under the image, one line per cluster saying what it is and the folder it lives in. Regenerate with `/graphify . --update` after big changes; `.graphifyignore` (repo root) keeps tiles, photos and generated data out of the graph.
- [ ] Screens (Explore, Hike, About, the 3D walk), the data sources and what they are used for, how a trip cost is computed and where each price comes from (real sources only, see task 1), how to run (`npm run doctor`, `setup`, `dev`, `check`, `e2e`), how to contribute (small PRs, `npm run check` green, no AI co-author lines), the team, licences and credits (`NOTICE.md`), the plans index (`docs/work/README.md`).
- [ ] Verify: every link and path in the README exists (`npm run docs:check` extended or a link check), the commands run on a clean clone, the graph image renders on GitHub.

## Acceptance
No assumed price anywhere; all 25 verify-final checks PASS; `meta.fake` false and no banner; no `make_fake_data` left; CLAUDE.md true; a fresh verifier agent re-derives one trip cost by hand from the sources on About and gets the number on the page.
