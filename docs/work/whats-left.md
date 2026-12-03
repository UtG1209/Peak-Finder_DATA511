# What is left (2026-11-30)

State: the 23 hikes, their data, 21 walks and the v2 Hike page are real and live. `node scripts/verify-final-23.mjs` on `main` passes 24 of 25 checks; the one failure is `meta.fake is false`. This file lists everything still open and which plan takes it. Plans: `plan-1` to `plan-5` in this folder. UI direction: `ui-design-plan.md`.

## A. Design and UI (plans 1 and 2)
| # | Item | Plan |
|---|---|---|
| A1 | Build Hike page v6: hero frame plays a looping walk clip, "3D walk ready" badge, viewfinder tag, 108 px two-line headline, four specs, nav, hero hold with slow zoom, numbered sections, match-cut ending | 1 |
| A2 | Remove the "Checkpoints and times" table: done, merged in PR #22 | done |
| A3 | Plan 5b gaps: quarter-card hover does not frame months, a few chart labels crowd, phone month chart opens slightly scrolled and the selection bar scrolls sideways, checkpoint pill uses the default start time, unused callout helpers in `lib/costParts.ts` | 1 |
| A4 | Design (Opus mockups, new `canvas-vN/` folder per page) then build for: Explore guided start, Explore map and rail, hike tile, 3D view, About, error / loading / 404 / empty states | 2 |
| A5 | Decision from `follow-ups.md` item 1: map pins hidden behind the guide card | 2 (decide in the design step) |
| A6 | Theme check of every new screen in dark and light, phone and tablet | 1, 2 |

## B. Walks and clips (plan 3)
| # | Item |
|---|---|
| B1 | Hero loop clip for every hike with a walk: 21 clips (WebM + MP4, 8 s, under 1.5 MB each, no audio) recorded from the real walk page by a script; one exists as a proof (`docs/design/hike-page/canvas-v6/img/walk-clip.*`, Angels Landing, last stretch only) |
| B2 | Walk page template: the Back button reads "Back toHalf Dome..." (missing space) on every walk; the strip end label overlaps the distance on short walks |
| B3 | The 3 legacy walks (`north_cascades` 40 MB, `angels_landing` 37 MB, `grand_canyon` 33 MB) are over the 30 MB rule |
| B4 | `walks/*/BUILD_REPORT.md` (21) and `.optimized.json` (18) ship to the live site because `vite.config.ts` copies the whole folder; `walks/angels_landing/clouds` duplicates `_shared/clouds` |
| B5 | Walk photos: only summer photos are real for the new walks, other seasons borrow one (accepted, stated on the page) |

## C. Data (plan 4)
| # | Item |
|---|---|
| C1 | After the 2026-11-30 data update one cost row has no DOT fare: Cadillac North Ridge from Seattle (`fare_one_way` 0, a documented DOT gap, so that trip is drive-only). Decision: keep drive-only with a line on About, or source a fare **Status 2026-12-02:** Accepted: stays drive-only; listed in `follow-ups.md` (accepted limits). |
| C2 | Permit fees marked UNVERIFIED and left at $0 in `pipeline/nps_fees.json` (no day-hike permit named on the NPS pages read): Grinnell Glacier (the optional Many Glacier boat is not modelled), Mesa Arch, Alum Cave to Mount LeConte (parking tag not included), Inspiration Point (the optional Jenny Lake shuttle boat is not modelled), Ryan Mountain. Permit extras charged only when awarded (Angels Landing $3 pp, Half Dome $10) are not modelled **Status 2026-12-02:** Done: the five fees checked on the NPS pages ($0); Smokies parking tag ($5) added for Alum Cave and Clingmans Dome; awarded-only permits stay excluded and the fees source says so. |
| C3 | Drive distance understated for Navajo Loop (about 1.3 mi), Hurricane Hill (about 17 mi; cut from the 23, check) and Clingmans Dome (about 7 mi). Add a sourced extra or say so on About **Status 2026-12-02:** Accepted: no data change; listed in `follow-ups.md` (Hurricane Hill is not in the 23). |
| C4 | Moro Rock and General Sherman use the Lemon Cove station (about 30 km away, about 6,000 ft lower), so the typical high is a foothills value. Decision needed **Status 2026-12-02:** Accepted: Lemon Cove kept with a caveat; listed in `follow-ups.md`. |
| C5 | Glacier closed months: NPS gives no dates (Highline, Grinnell). Accepted limit unless a source is found **Status 2026-12-02:** Accepted; listed in `follow-ups.md`. |
| C6 | Weak figures (net gains for Fairy Falls, Alum Cave, Mount Washburn, Clingmans Dome, Longs Peak; route-derived Highline max elevation; Moro Rock USGS summit): accepted limits, listed on About **Status 2026-12-02:** Accepted; listed in `follow-ups.md`. |
| C7 | Profiles: Cadillac (scale 1.30) and Highline (1.21) use a documented scale; four hikes (`anhinga-trail`, `grinnell-glacier`, `mount-washburn`, `zion-narrows`) have no file in `data/processed/lane2/profiles`, so their source needs confirming; Fairy Falls and Grinnell start at the old walk start **Status 2026-12-02:** Checked: all four profiles exist (Mount Washburn and Grinnell from their walks, Anhinga and Zion Narrows from the trail kit); the Fairy Falls and Grinnell start points stay open (overflow O4). |
| C8 | Advice cards: 7 real, the Las Vegas fare card is hard-coded in `pipeline/advice.py`, not computed |
| C9 | Flip `meta.fake` to false through `pipeline/meta.py`, remove the banner and About notice, fix the wording that is already false ("trailheads and profiles are sample data") **Status 2026-12-02:** Done: `meta.fake` is false, banner and About notice removed. |
| C11 | **Every price and rate must be a real, sourced value, none assumed (user request 2026-11-30).** Today three inputs are team assumptions: rental car $60 a day, fuel economy 25 mpg, and the GSA meal rate fallback of $68. Gas is real (EIA weekly price) but only for the home city's PADD region. To do: a sourced daily rental rate (and the real rental taxes and fees), fleet fuel economy from the EPA, gas priced for both ends of the drive (home region and park state) from EIA, drive time and distance from ORS shown with the average speed they imply (km, km/h, hours), and "drive" versus "fly" computed from those, with each source and as-of date on About and in the cost popover. Anything that cannot be sourced is shown as a labelled range, never as a single made-up number **Status 2026-12-02:** Done: rental car (Avis and Hertz), fuel economy (EPA), gas at both ends (EIA), meals and lodging (GSA), each with a dated source in `meta.cost_sources`. |
| C10 | Optional: stop photos on the trail (66 stops of the priority hikes have none; the page says so in words) |

## D. Cleanup (plan 4, from the 2026-11-30 audit)
1. Retire `scripts/make_fake_data.py` (about 520 lines, now a no-op): its wrappers (`package.json` `fake-data`, `Makefile`, `docs/SETUP.md`), the `ci.yml` "Fake data is reproducible" step, the step D4 branch in `pipeline/walks/build_walk.py`, `fake_notice`.
2. Dead exports: `applyDifficultyVars`, `hexToRgba`, `walkAssetUrl`, `defaultMode`; test-only helpers `labelMode`, `quarterTags`, `PART_CALLOUT`, `calloutHeight`, `DIFFICULTY_COLORS`, `beforeDark` (with their tests); `HikeCard.tsx` placeholder-author branches.
3. Dead CSS in `app/src/styles/hike.css`: `.chart-legend` selectors, `.costgrid`, `.hatch-a/b`, `.qlabel .mark`, `.amt`, `.peak-*`, duplicate `.p-*` fills (after a visual check).
4. Dependencies: `us-atlas` unused (map uses the committed topo file); check whether `@emnapi/*` can go.
5. Stale text: CLAUDE.md lines 10, 36, 299, 322 to 324 ("Still fake...", `make_fake_data.py`); README "runs on fake data" and the broken `CONTRIBUTING.md` link; "40 hikes" comments in `view3d/scene.ts`, `pipeline/daylight.py`, `pipeline/travel.py`; docs that still say lane briefs or 38/40 hikes; dead doc references (`FINAL_REPORT.md`, `OPTIMIZATION_*.md`, `hikes_seed.csv`, `new8.csv`, `all-hikes.spec.ts`); `.github/workflows/ci.yml` comments.
6. Clutter: root `errors.md` (deletion pending), `graphify-out/` (cache and dot files ignored, report and graph committed), `docs/design/` is gitignored but `docs/design/hike-page/**` is tracked (pick one), `docs/reference/oct29-prototype.html` (2.8 MB, decision), `docs/KICKOFF_PROMPT.md` (decision), one-off scripts `pipeline/walks/patch_legacy_navigation.py` and `pipeline/cut_to_final.py` (decision).
7. Tests: the flaky "bubbles jump" e2e test (wait on state, not time); the cloud-replay edge case (clear the saved scroll entry on mount).

## E. Optimization (plan 5)
Everything in the old Plan 6, re-run on the final UI: bundle, data, photos, walks, interaction, styles, CI. Measure first, change second, measure again. Ends with the release sweep.

## F. Release (end of plan 5)
`npm run check`, `npm run e2e`, `npm run verify:final` (all 25 PASS), integration walk on the production build under the Pages base path, deploy from `main`, live-link check, final verifier agent, `FINAL_REPORT.md`.

## G. Decisions needed from the team before work starts
1. C1: the one zero-fare row (Cadillac North Ridge from Seattle): drive-only note, or a researched fare. **Answered 2026-12-02** (`docs/DECISIONS.md`).
2. C2: verify the five fees against the park pages, or accept $0 with a line on About. **Answered 2026-12-02** (`docs/DECISIONS.md`).
3. C4: Moro Rock and General Sherman: use a closer or higher station, or keep Lemon Cove with a loud caveat. **Answered 2026-12-02** (`docs/DECISIONS.md`).
4. A5: pins behind the guide card (keep, move the card to the side, or unblur the pins).
5. D6: keep or drop `docs/design/` tracking; `oct29-prototype.html`, `KICKOFF_PROMPT.md` and the two one-off scripts. **Answered 2026-12-02** (`docs/DECISIONS.md`).
6. B3: accept the 3 legacy walks as they are, or optimize them to 30 MB (plan 3 task 4).
7. Hero clip scope: all 21 walks (plan 3 default) or the featured 3 first.
