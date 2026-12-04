# Plan 2: redesign and build Explore, About and the states

**Estimate: 24 hours.** Language: React, TypeScript, CSS, plus mockups by Opus subagents. Keys: none. Spec: `ui-design-plan.md` (Explore, About, States) and `docs/design/ui-decisions.md`.
**You own:** `app/src/screens/Explore/**`, `app/src/screens/About/**`, `app/src/components/**` except `charts/` and `Photo.tsx`, `app/src/styles/explore.css`, `about.css`, `map.css`, `view3d.css`, `base.css`, the base of `tokens.css`, `app/e2e/explore*.spec.ts`, `map-ui`, `view3d`, `screens`, `a11y`, `layout`, `keyboard` specs, CLAUDE.md section 2 "Explore" and "About".
**Do not touch:** the Hike page (Plan 1), data files, `walks/`, `pipeline/`.
**Waits:** none to start. The design step needs the user to pick between mockups: ask early, in one message, so the build is not idle. Task 5 (About prices) needs Plan 4 task 1.
**Branch:** `plan-2/explore-about`.

## Task 1: design step with Opus (5 h, includes the user's choice)
- [ ] One fresh Opus subagent per page group, in parallel, into `docs/design/explore/canvas-v1/`, `docs/design/about/canvas-v1/`, `docs/design/states/canvas-v1/`. The brief is `ui-design-plan.md` plus `docs/design/ui-decisions.md` plus the page's current code and screenshots of the live page. The guided-start mockup must show the three options for the pins-behind-the-card question (follow-ups item 1).
- [ ] Each agent screenshots dark and light, 1440x900 and 390x800, and fixes what it sees. Real data and photos only, no invented numbers, no new charts.
- [ ] Present the mockups; the user picks; append the choices and rejections to `docs/design/ui-decisions.md`. Verify: the file has a dated entry per page.

## Task 2: guided start (4 h)
- [ ] Build the chosen guided start. Keep behaviour: three steps, `go=1`, blur until "Show hikes", every step skippable, URL state.
- [ ] Test first: e2e that the card is not covering all pins in the chosen option, "Show hikes" unblurs, the URL round-trips.

## Task 3: map, rail, list, hike tile (5 h)
- [ ] Restyle to the principles: photo-first tile with the large sharp photo, "3D walk ready" static badge when the hike has a walk, "Open this hike" as the one primary button, one light direction on the map chrome, big numbers in the rail, quieter empty state. Keep every behaviour in CLAUDE.md section 2 Explore (marker rules, nudging, hover linking, `pick`, Back, spin the wheel, share, metric toggle).
- [ ] Remove `HikeCard.tsx` placeholder-author branches (no photo has one; `verify-final-23` already enforces it).
- [ ] Verify: `explore*.spec.ts`, `map-ui`, `a11y`, `keyboard`, `layout` green; screenshots match the chosen mockup.

## Task 4: 3D view dashboard (2 h)
- [ ] Restyle the linked dashboard to the same system. Fix the stale "40 hikes" comment in `view3d/scene.ts`. Keep `view=3d`, desktop-only, WebGL fallback and the 250 KB gzip chunk budget.
- [ ] Verify: `view3d.spec.ts` and `node scripts/check-budget.mjs` green.

## Task 5: About (3 h, last; after Plan 4 task 1)
- [ ] Build the chosen About. Content: sources with links and dates, the worked match example, costs with every real price source (rental, fuel economy, gas, fares, lodging, fees) as written by Plan 4 into `meta.cost_sources`, times, honest limits including the accepted data limits from `whats-left.md` section C (decided 2026-12-03: written as text in About, not stored in `meta.json`; already added to the current About).
- [ ] Remove the "Work in progress" notice and `.about-notice` CSS once `meta.fake` is false (coordinate with Plan 4 task 3: they flip the flag and delete `FakeBanner.tsx` and `.fake-banner`; you delete the About usage in the same merge window).
- [ ] Verify: About e2e checks every source link has an `href` and a date; no word "sample" or "placeholder" remains.

## Task 6: states (2 h)
- [ ] Build the chosen loading, data-failed, unknown-hike-id and no-match pages, in both themes.
- [ ] Verify: e2e stubs a failing data request and sees one line, Retry and a link to About; a bad `/#/hike/xyz` shows the friendly page, not a blank.

## Task 7: tests and sweep (3 h)
- [ ] axe on every screen in both themes; keyboard-only run of Explore; phone and tablet layout specs.
- [ ] Update CLAUDE.md section 2 "Explore" and "About" and the "State of the repo" lines for these screens.
- [ ] Verify: `npm run check` and `npm run e2e` green.

## Acceptance
Every page equals its chosen mockup at desktop and phone in both themes; nothing on any page says sample or placeholder; a fresh verifier agent clicks every control on Explore and About and finds none dead.
