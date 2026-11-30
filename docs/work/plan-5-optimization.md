# Plan 5: optimize everything, then release

**Estimate: 24 hours: about 17 h of work that runs in parallel with plans 1 to 4, and about 7 h that start when they have merged.** Language: TypeScript, Python, CI YAML. Keys: none. The old Plan 6 (`docs/work/Old Plans/final-23/plan-6-optimize-everything.md`) is the reference for the numbers and ideas; this plan re-runs it on the final UI.
**Rule for the whole plan:** measure first, change second, measure again. No change lands without a before and after number in `docs/work/OPTIMIZATION_REPORT.md`. Behaviour, data shapes and CLAUDE.md section 3 do not change.
**You own:** `app/vite.config.ts` except the walks copy step (Plan 3), `app/index.html`, `app/src/styles/fonts/**`, `app/src/components/Photo.tsx`, `pipeline/catalogue/photos.py`, `app/public/photos/**`, `.github/workflows/**` timing and caching (Plan 4 owns step contents), `scripts/check-budget.mjs` except the clip and walks checks (Plan 3), `docs/work/OPTIMIZATION_REPORT.md`, `docs/work/FINAL_REPORT.md`.
**Do not touch:** Hike or Explore component code before they merge (Plans 1 and 2); after they merge you may change them only for a measured reason listed in the report.
**Branch:** `plan-5/optimize`.

## Today's numbers (2026-11-30, remeasure in task 1)
First load: initial JS 117.1 KB gzip (budget 150), map chunk 286.7 KB (350), 3D chunks 153.9 KB (250), up-front data 348.9 KB raw (1,024). Photos about 4.1 MB, walks about 160 MB plus 21 clips (about 20 MB after plan 3). CI about 6 min. Targets are in the old Plan 6 and kept: initial JS down at least 15%, Lighthouse mobile 90+ and CLS under 0.05 on Explore, Hike and About, photos at most 150 KB each (WebP or AVIF with fallback), up-front JSON under 500 KB, 60 fps filter drag with 23 markers, CI under 4 min cold.

## Task 0: the `Photo` component stub (1 h, merge first, in your first hour)
- [ ] Create `app/src/components/Photo.tsx` (props `{ src: string; alt: string; width: number; height: number; priority?: boolean; className?: string }`) rendering a plain `<img loading=lazy>` for now; `priority` sets `loading="eager"` and `fetchpriority="high"`. Plans 1 and 2 use it for every photo from day one; task 4 later upgrades it to `<picture>` with WebP and AVIF without changing its props.
- [ ] Verify: a unit test renders both modes; `npm run check` green. Tell Plans 1 and 2 it is merged.

## Task 1: baseline (3 h, no code changes; repeat at the end as task 7)
- [ ] `npm run build`, `node scripts/check-budget.mjs`, bundle report, Lighthouse mobile and desktop on `vite preview` for Explore, a Hike page (Angels Landing and a no-walk hike), About and the 3D view, Chrome traces for filter drag, quarter change, map hover, scrubber, the cloud transition and the hero clip; `du -sh` per folder and the ten biggest files; time every CI job (`gh run view`).
- [ ] Write it all as the "before" column in `docs/work/OPTIMIZATION_REPORT.md`.

## Task 2: bundle and loading (4 h)
- [ ] Dead exports with no importer (from Plan 4's audit): `applyDifficultyVars`, `hexToRgba`, `walkAssetUrl`, `defaultMode`, `DIFFICULTY_COLORS`, `beforeDark`, each removed together with its test; use `knip` or `ts-prune` and confirm with `git grep` before deleting.
- [ ] Route-level lazy loading for Explore, Hike, About; D3 imported per module; Framer Motion through `LazyMotion` and `m.`; zod only where data is parsed; MapLibre and three.js stay separate lazy chunks with nothing of them in the entry.
- [ ] Preload only `hikes`, `hike_month`, `meta`; fetch `travel`, `cost`, `advice` when a hike or city needs them; one shared fetch and parse per file.
- [ ] Verify: `check-budget.mjs` shows initial JS at least 15% lower than the baseline, and e2e green.

## Task 3: fonts and styles (2 h)
- [ ] Subset the three families to the used latin glyphs, `font-display: swap`, preload only the two above-the-fold fonts, keep the metric-matched fallbacks; `content-visibility: auto` on below-the-fold Hike sections (coordinate with Plan 1: a one-line CSS rule in their file, sent as a PR comment, not edited by you).
- [ ] Verify: CLS under 0.05 in Lighthouse; contrast and design-rule checks green.

## Task 4: photos (3 h)
- [ ] `pipeline/catalogue/photos.py` converts the 23 photos to WebP (AVIF if it saves over 20%) at 900 px wide with JPEG fallback; the licence and credit check stays; update the photo test to accept the new formats. Upgrade `Photo.tsx` to `<picture>`.
- [ ] Hero photos: keep at least the source resolution and never upscale; the hero poster for each clip is made by Plan 3, convert it with the same script.
- [ ] Verify: every photo at most 150 KB, total under 2.5 MB; `verify-final-23` photo checks green.

## Task 5: data files and profiles (4 h)
- [ ] Drop fields nothing reads (check each against `schema.ts` and `git grep`), round floats to the precision shown. Simplify profiles with Douglas-Peucker to about 2,000 points while keeping the Tobler time within 1% (test it). Stop tracking `data/processed` duplicates only if CI can regenerate them (otherwise leave; decide and note in `docs/DECISIONS.md`).
- [ ] Verify: up-front JSON under 500 KB raw; the Tobler total for five hikes unchanged within 1%; `npm run validate:data` green.

## Task 6: pipeline and CI speed (3 h)
- [ ] `--only <hike-id>` on every pipeline script that lacks it, parallel per-park work with a small thread pool, retry with backoff for the EPA timeout, mark the network tests so CI can skip them on a warm cache. CI: cache `~/.cache/ms-playwright`, npm and pip, run jobs in parallel, split e2e by project.
- [ ] Verify: CI under 4 min cold and 2 min warm on a real run; no job lost.

## Task 7: after plans 1 to 3 merge: interaction and final numbers (4 h)
- [ ] Repeat task 1 on the final UI. Fix what the traces show: Explore filter drag 60 fps with no long task over 50 ms, hero hold and scrubber moving with transforms, the hero clip paused off screen and not loaded for reduced motion, no layout shift from the clip frame, marker updates through `setData` or paint expressions, pixel ratio capped at 2, three.js render on demand with disposal.
- [ ] Verify: every target in the table at the top is met or the report says why not, with numbers.

## Task 8: release sweep (3 h)
- [ ] `git pull`, `npm run setup`, `npm run validate:data`, `python3 -m pytest pipeline`, `npm run check`, `npm run e2e`, `node scripts/verify-final-23.mjs` (25 of 25 PASS).
- [ ] Walk the integration map in `docs/work/Old Plans/final-23/README.md` row by row on the production build under the Pages base path, desktop and a phone-width window, dark and light, including the hero clip on three hikes and a no-walk hike.
- [ ] Deploy from `main`, open the live link and repeat the walk quickly.
- [ ] A fresh verifier agent with no memory of the work reads CLAUDE.md and this folder, runs the commands above, clicks every control on Explore, Hike and About, types every URL parameter by hand (`from, q, temp, crowd, smoke, rain, travel, diff, 3d, units, go, pick, view`), opens a Share link in a private window, and reports PASS or FAIL per line. Save the report as `docs/work/FINAL_REPORT.md` with the date, the commit and the evidence. The release is not done with a FAIL in it.

## Acceptance
`docs/work/OPTIMIZATION_REPORT.md` has before and after for every target; `npm run check`, `npm run e2e`, `verify:final` green on a clean clone; the live link is verified; `FINAL_REPORT.md` is saved.
