# Plan 1: build the Hike page v6

**Estimate: 24 hours.** Language: React, TypeScript, CSS. Keys: none. Spec: `ui-design-plan.md` (Hike page section and the hero clip contract) and the mockup `docs/design/hike-page/canvas-v6/index.html` (open it; it is the target).
**You own:** `app/src/screens/Hike/**`, `app/src/components/charts/**`, `app/src/styles/hike.css`, `when.css`, `hero.css` and the "Hike v6" block at the end of `tokens.css`, `app/e2e/hike*.spec.ts`, `walk-back.spec.ts`, the "Hike page" subsection of CLAUDE.md section 2.
**Do not touch:** data files, `walks/`, `pipeline/`, Explore, About, `models/` formulas (ask Plan 4 or the owner).
**Waits:** none to start. Task 5 (cost facts) needs Plan 4 task 1 merged for the real numbers; do it last.
**Branch:** `plan-1/hike-page` (start from `main` after the git steps in `README.md`).

## Interfaces
- Consumes: `app/public/clips/clips.json` and `<id>.webm|.mp4|.jpg` from Plan 3 (contract in `ui-design-plan.md`). Until a clip exists for a hike the hero shows the still photo; Angels Landing's proof clip is at `docs/design/hike-page/canvas-v6/img/walk-clip.*` (copy it to `app/public/clips/` for development only if Plan 3 has not merged yet; do not commit a copy that Plan 3 will replace).
- Consumes: `<Photo>` from `app/src/components/Photo.tsx` (Plan 5 task 0 merges a stub `<img>` wrapper in its first hour). Use it for every photo.
- Produces: `app/src/screens/Hike/HeroClip.tsx` (props `{ hikeId: string; poster: string; label: string; href: string }`), used again by Plan 2 for the hike tile badge only as a static badge (not the clip).

## Task 1: commit the table removal and take main (0.5 h)
- [ ] On branch `remove-checkpoint-table` (local, uncommitted): review `git diff`, run `npm run check`, commit "Hike page: remove the checkpoint table". Merge `main`; conflicts are expected in `hike.spec.ts`, `ElevationProfile.tsx`, `trail.css`, `TrailSection.tsx`. Keep both sides' intent (main added a "no stop photo" tile and an elevation-axis helper).
- [ ] Verify: `npm run check` green; the three e2e tests that used the table read from the profile dots and the stop card.

## Task 2: `HeroClip` component and clip rules (3 h)
- [ ] Test first (`HeroClip.test.tsx` and an e2e in `hike-ui.spec.ts`): with `prefers-reduced-motion`, no `<video>` element is created and the poster shows; with no clip in `clips.json` the still photo shows and there is no badge; with a clip the video starts after the `load` event and only becomes visible once `playing` fires; if the video errors the poster stays; nothing from `walks/` is requested on first paint (the existing budget check stays green).
- [ ] Implement `HeroClip` (WebM first, MP4 second `<source>`, `muted loop playsInline`, `preload="none"` then `play()` after `load`, `IntersectionObserver` to pause off screen).
- [ ] Verify: component test passes; `node scripts/check-budget.mjs` unchanged.

## Task 3: hero v6 (6 h)
- [ ] Build to the mockup, with the real data: nav (wordmark, section links, Share, theme toggle, primary "Walk it in 3D", hidden when no walk), hero frame as link to `walk_path?season=<season of the chosen quarter>` (the same action as the button), "3D walk ready" badge, viewfinder tag "Walk this trail in 3D", headline = hike name in two lines (clamp from the type scale up to the new token, about 108 px on wide screens, tracking -4%), answer sentence from `models/headline.ts`, four specs (NPS length, climb, summit, typical total time from the Tobler timeline), credits (clip: USGS The National Map, Mapzen/AWS Terrain Tiles, OpenStreetMap; photo: Commons credit).
- [ ] Photos go through `<Photo>` and are never shown wider than their file (the hero photos are 878 px wide today; overflow item O6 in `README.md` delivers larger open-licence versions: use them when merged, no layout change needed).
- [ ] No-walk variant for Anhinga Trail and Zion Narrows: still photo, plain credit, no badge, no tag, no button.
- [ ] Add the "Hike v6" token block to `tokens.css` (headline size, hold distance, frame radius) and nothing else; `npm run design:check` green.
- [ ] Verify: screenshots of Angels Landing (walk) and Anhinga Trail (no walk), dark and light, 1440x900 and 390x800, match the mockup; axe clean.

## Task 4: hero hold, numbered sections, match cut (4 h)
- [ ] Hero holds for about 220 px of scroll while the photo zooms about 7% and the text rises a little; implemented with one scroll progress value (`useScrollProgress`), transform and opacity only; disabled with reduced motion and below 860 px. The page scrolls inside `.hikepage`, not the window (existing rule: use that element for scroll listeners).
- [ ] Sections numbered 1 to 5 on one ruled line (When, Advice vs data, On the trail, How much, Similar hikes), no fade-in slides.
- [ ] Match cut ending: same clip frame as the final call to walk; plays only while visible.
- [ ] Verify: Playwright scroll test checks the hold, that reduced motion has none, and that no horizontal scroll exists at 390 px.

## Task 5: cost facts (3 h, last; after Plan 4 task 1)
- [ ] Under the cost controls show, when "Drive" is chosen: distance (mi and km), hours and the average speed they imply (`drive_mi / drive_hr`, no new data field), fuel price, fuel economy and rental or fuel line items each with its source line (from `meta.cost_sources`). The popover and About use the same wording.
- [ ] Verify: unit test for the speed line; e2e picks a city, switches to Drive, sees distance, hours and km/h, and the source text; "Typical, from past data. Not a price quote." remains.

## Task 6: Plan 5b gaps and dead UI code (5 h)
- [ ] Quarter-card hover frames its three months on the chart.
- [ ] Crowded chart labels no longer overlap (list the cases found by the 23-hike screenshot sweep).
- [ ] Phone month chart opens at its start and the selection bar does not scroll sideways.
- [ ] The checkpoint pill uses the chosen start time, not the default.
- [ ] Delete unused helpers in `lib/costParts.ts` (`labelMode`, `quarterTags`, `PART_CALLOUT`, `calloutHeight`) with their tests; delete dead `hike.css` rules (`.chart-legend`, `.costgrid`, `.hatch-a/b`, `.qlabel .mark`, `.amt`, `.peak-*`, duplicate `.p-*` fills) after a visual check in both themes; delete `HikeCard.tsx` placeholder-author branches only if Plan 2 has not (coordinate: Plan 2 owns `HikeCard.tsx`).
- [ ] Verify: `npm run check` green; screenshots before and after are identical except the fixes.

## Task 7: tests and sweep (3 h)
- [ ] `hike-all.spec.ts` visits all 23 hikes at each quarter in dark desktop and light phone, now also asserting: hero exists, headline text equals the hike name, clip or poster present, no console errors, no sideways scroll.
- [ ] Keyboard: nav, frame link, Back and Forward, arrow keys; reduced-motion spec for the hero.
- [ ] Update CLAUDE.md section 2 "Hike page" to the built state.
- [ ] Verify: `npm run check` and `npm run e2e` green (`PW_PORT=4391` if port 4173 is taken; never kill another project's server).

## Acceptance
A fresh verifier agent opens the live preview, compares the page against `canvas-v6` at four sizes and both themes, and finds no difference that is not listed in the PR; the 23-hike sweep passes; CLAUDE.md is true.
