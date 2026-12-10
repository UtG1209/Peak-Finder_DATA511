# UI design plan for all pages (2026-11-30)

> Note 2026-12-09: Anhinga Trail and Cadillac North Ridge were removed from the app; mentions of them below are historical.

Source of truth for how every screen should look and move. The decisions behind it (what the user approved and rejected) are in `docs/design/ui-decisions.md` (local file; the mockups are in `docs/design/hike-page/`: `canvas-v2` is the built page, `canvas-v6` is the final Hike page mockup). Plans 1 and 2 build it; Plan 5 checks speed after.

## Principles (apply to every page)
1. **Real photography leads.** One large, sharp photo per screen, never stretched or shown wider than its file; it fades into the page on its edges instead of sitting in a card.
2. **One light direction.** A warm light from the upper right; everything agrees with it. Darken toward the bottom left where the text sits. No box behind headline text.
3. **One answer in plain words, big.** The page name or the answer is the headline (about 108 px on a wide Hike page, two lines, bottom left, tracking about -4%, Fraunces). It says what the page does.
4. **One thing only Peak Finder has.** The viewfinder tag locked on the trail ("Walk this trail in 3D") is the signature detail. Reuse it, do not invent a second one per page.
5. **One primary button per screen.** On a Hike page with a walk it is "Walk it in 3D".
6. **3D walk leads.** It is the main selling point: the hero frame plays the loop clip and is the doorway to the walk. A hike without a walk (Anhinga Trail, Zion Narrows) is a still photo, no badge, no button, no promise.
7. **Keep the app's tokens.** Warm dark and cream canvas, one terracotta accent, Fraunces / Inter / Archivo. The "9 moves" article's palette-from-photo and new typeface are proposals only. No palette or font change without asking.
8. **No new charts, no invented numbers.** Restyle and re-sequence the charts that exist; every number comes from the data files.
9. **Scroll is one camera.** The hero holds briefly with a slow zoom (about 7%), then sections follow along one ruled line with fixed labels `1 | WHEN TO GO`, `2 | YOUR ROUTE`, `3 | TRIP COST`, `4 | SIMILAR HIKES`, no fade-in slides. The page ends after Similar hikes. Off with `prefers-reduced-motion` and below 860 px.
10. **Both themes, phone and tablet, keyboard, axe.** Every screen designed and checked in dark and light; contrast at least 4.5:1; tokens only (`npm run design:check`).
11. **Rules in CLAUDE.md section 3 still hold:** answer first, show the work, typical not exact, never a dead end.

## Page by page

### Hike page (final design: `canvas-v6/index.html`, built by Plan 1)
- **Nav:** wordmark, section links, Share, theme toggle, and one primary "Walk it in 3D" button (hidden when no walk).
- **Hero:** left or full-width large photo frame that is a link to the walk and plays the clip (poster = the still photo; the clip loads only after page load and only shows once playing; reduced motion shows the still). "3D walk ready" badge top right. Viewfinder on the trail with the tag "Walk this trail in 3D". Headline = hike name, two lines. Under it the real answer sentence from `models/headline.ts`. Four real specs (length, climb, summit, typical time). Photo credit and clip credit (USGS The National Map, Mapzen/AWS Terrain Tiles, OpenStreetMap, plus the Commons credit of the photo).
- **Sections 1 to 4** on one ruled line: `1 | WHEN TO GO`, `2 | YOUR ROUTE`, `3 | TRIP COST`, `4 | SIMILAR HIKES`. Keep dynamic headings below the first three labels; the Similar hikes label is its heading. Quarter cards over the month chart, profile with scrubber and stop card, daylight band and the quarter table stay; the checkpoint table is gone.
- **How much:** cost bars as built, with the real sources; add the drive facts under the controls: distance, hours and the average speed they imply (see `plan-4` task 1).
- **End:** match cut: the same clip in the same frame as the final call to walk. Plays only while on screen.
- **No-walk variant:** still photo, plain credit, no 3D button, no badge, no match cut.
- **New tokens** (in `tokens.css`, a block marked "Hike v6"): hero headline size, hero hold distance, clip frame radius. Nothing else new.

### Explore: guided start (design step first, built by Plan 2)
- Today: blurred map with a three-step card (home city, quarter, limits) and "Show hikes". Decision to make in the design step (follow-ups item 1): pins are hidden behind the card. Options to mock: (a) card moved to a side so pins show through the blur; (b) unblurred pins with only the card; (c) keep. Mockups must show all three; the user picks.
- Apply the principles: a real photograph or the real map as the large subject, headline that says what to do ("Pick where you start, when, and how far you will go"), one primary button "Show hikes", the viewfinder motif for the map's first hike.

### Explore: map, rail, list, tile (design step first, Plan 2)
- Keep: marker rules (size = match %, colour = difficulty), ruled rail, ranked list, hover linking, URL state, Back behaviour.
- Restyle: photo-first hike tile (large sharp photo, "3D walk ready" badge when it has a walk, "Open this hike" as the one primary button), one light direction on the map chrome, headline-size numbers in the rail, quieter empty state.
- 3D view (desktop only): same restyle of its dashboard; no new data.

### About (design step first, Plan 2)
- Same system: big plain headline, ruled sections, sources with links and dates, the worked match example, costs with the real price sources (rental, fuel economy, gas, fares, lodging, fees), times, honest limits including the accepted data limits from `whats-left.md` section C.
- The "Work in progress" notice disappears with `meta.fake`.

### States (Plan 2)
Loading skeletons, data failed (one line, Retry, link to About), unknown hike id (friendly page), no match (nearest misses and the one-click fix), no home city, missing factor (grey cell in words). All in both themes.

## Clearing what is no longer needed (UI side; code cleanup is in `plan-4`)
- Delete `FakeBanner` and the About notice when `meta.fake` flips (Plan 4 flips, Plan 2 removes the About wording, Plan 1/2 delete component and CSS together).
- Delete the old Hike header and fit-breakdown rules in `hike.css` that `hero.css` overrides, plus the dead selectors (`.chart-legend`, `.costgrid`, `.hatch-a/b`, `.qlabel .mark`, `.amt`, `.peak-*`, duplicate `.p-*` fills): Plan 1, after a visual check in both themes.
- Delete the unused type-scale classes in `base.css` only after a decision (they may be an intended scale).
- No test or sample content on any screen: every photo, number and string is real or labelled.

## Process for each page with a design step
1. A fresh Opus subagent makes mockups for the page in `docs/design/<page>/canvas-vN/index.html` (real data and photos, both themes, phone and desktop, screenshots checked by the agent). The brief includes this file, `docs/design/ui-decisions.md`, the page's current code, and the rejected list.
2. The user picks and comments; the decision is added to `docs/design/ui-decisions.md`.
3. The plan owner builds it in the app on a branch, with `npm run check` and `npm run e2e` green, then a verifier agent compares the build to the mockup screenshot.

## Hero clip contract (used by plans 1, 3 and 5)
- Files: `app/public/clips/<hike-id>.webm`, `.mp4`, poster `<hike-id>.jpg`; list in `app/public/clips/clips.json` (`{"<hike-id>": {"webm": bytes, "mp4": bytes}}`).
- Rules: 8 seconds, no audio, each file at most 1.5 MB, seamless loop, made only by `pipeline/walks/make_clip.py` following `docs/WALK_CLIPS.md`.
- The Hike page shows the clip only when the hike has a `walk_path` and an entry in `clips.json`; otherwise the still photo. Nothing under `walks/` loads on the first screen.
