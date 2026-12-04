# Fix 1: Explore results, map controls and map clarity

**Estimate: 6 hours.** Area: Plan 2 (Explore). Target branch: `plan2-explore`.
**Owns:** `app/src/screens/Explore/**`, Explore-owned helpers and controls in `app/src/components/`, `app/src/lib/filters.ts`, `app/src/lib/explore.ts`, `app/src/styles/explore.css`, `map.css`, and Explore browser specs.
**Coordinate:** the Explore Three.js bundle budget assertion with the budget-check owner; remove only the Explore-map assertion, keeping 3D-walk size checks.
**Do not touch:** Hike detail components, `walks/**`, `pipeline/**`, or the Spin the Wheel implementation. Another person owns the wheel work.

## Decisions

- Remove the Explore 3D map and dashboard completely. This does not remove the individual 3D trail-walk pages or their Hike-page entry points.
- Remove the Explore “Has 3D walk” filter, the map marker readiness rings, the selected-hike card’s “3D walk ready” badge, and the readiness legend item. All hikes already have 3D walks.
- Rank hikes that fit the active limits by match score. Show every hike displayed as 100%; if fewer than seven display as 100%, fill the visible set to seven with the next-highest matches. If more than seven display as 100%, show all of them.
- Apply that result set to the ranked list and emphasized map results. Keep lower-ranked hikes that still fit as muted markers, and retain the existing hollow markers for hikes that fail a limit.
- The count reads “N shown · M fit.” “M fit” counts every hike that fits, including lower-ranked hikes.
- Zoom to results and the plus/minus controls use the qualifying top-result set. Plus/minus recenter on that set as they step zoom. Whole US resets to the same centered starting bounds.
- “How to read the map” contains only Easy, Moderate, and Hard. The selected-hike card labels its reason columns Factor, Value, and Note.
- Ignore the review-work note. Do not change the Spin the Wheel behavior or its candidate pool.

## Tasks

### 1. Remove the Explore-only 3D map and readiness controls

- [ ] Remove the 2D/3D view toggle, Three.js map/dashboard rendering, Explore `view=3d` state, and the “Has 3D walk” control/state. Old URLs with those parameters must open the ordinary 2D map.
- [ ] Remove map readiness rings, the readiness legend item, and the HikeCard readiness badge while preserving walk links on the Hike page.
- [ ] Remove the Explore-specific lazy-chunk budget check and stale Explore 3D-view documentation; preserve walk-page and walk-size checks.
- [ ] Update the Explore subsection and URL/filter example in `CLAUDE.md` to remove the Explore 3D map, 3D-walk-only filter, and readiness rings/badge.
- [ ] Verify: `npm run check`, `npm run e2e`, `node scripts/check-budget.mjs`; test a legacy `view=3d&3d=1` URL falls back to the 2D map.

### 2. Rank and display the result set

- [ ] Build the visible set from fitting hikes, sorting by the existing match score. Treat a displayed 100% (`Math.round(match) === 100`) as part of the uncapped 100% group; otherwise fill to seven.
- [ ] Keep the total fitting count separate from the displayed set. Use the displayed set for the ranked list, normal map markers, “Zoom to results,” and result-centered zoom controls; mute lower-ranked fitting markers and preserve failed-limit markers.
- [ ] Keep Spin the Wheel on its current data path; do not trim or reorder its pool as part of this change.
- [ ] Add regression cases for zero fits, one through six displayed 100% matches, exactly seven, more than seven, lower-ranked fill, and more than seven displayed 100% matches.
- [ ] Verify: Explore unit/browser specs and `npm run e2e` at desktop and phone sizes.

### 3. Simplify the legend and selected-hike card

- [ ] Restrict the legend to difficulty labels Easy, Moderate, and Hard.
- [ ] Add Factor / Value / Note headers to the selected-hike card’s existing reason columns; remove its 3D readiness badge.
- [ ] Verify: keyboard and screen-reader labels remain clear; visual checks pass in light/dark themes and at 1440×900 and 390×800.

### 4. Repair map navigation controls

- [ ] Fit the qualifying top-result coordinates on “Zoom to results.” Make plus/minus recenter on the same result-set bounds/center while zooming in/out. Make Whole US restore the initial centered view.
- [ ] Verify: browser tests cover one result, clustered results, geographically spread results, no fits, and Whole US after repeated map movement.

## Acceptance

Explore has no 3D map view or 3D-readiness UI; the Hike page still opens every walk. The visible results follow the uncapped displayed-100%/seven-result rule, muted lower-ranked pins remain distinguishable, the count reports shown and total fitting hikes, and all map controls target the expected geography. The legend and card headings match the decisions above. `npm run check`, `npm run e2e`, and the remaining budget checks pass.
