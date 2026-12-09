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

## Ponytail audit log (2026-12-02, whole repo, nothing was run)
Read: models, URL state, loaders, cost and what-if code, CI and deploy files, the walk page's URL handling, part of the pipeline. Not read: most of the Python pipeline (`ghcn.py`, `epa_aqi.py`, `travel.py`, `cost.py`, `profiles.py`), React screens and charts, the three.js scene, data accuracy, the Playwright specs. Verdict: healthy; fix 1 first, then 2 and 3. Each item names the plan that owns the files (see README); a non-owner sends the owner the exact line.

**Must fix**
- [ ] **A1. Walk Back link accepts `javascript:` and any URL** (Plan 3: `pipeline/trail_kit/template/template.html:L424-448`, copied into all 21 `walks/*/index.html`). `walks/x/index.html?back=javascript:alert(1)` runs script on the site's origin when Back is clicked with no history; `back=https://evil.example` is an open redirect. Fix: `backUrl = requested?.startsWith('#/') ? siteRoot.href + requested : siteRoot.href`; patch the template, then apply the same text edit to the 21 built pages (no kit tile steps). Verify: `git grep "new URL(requested" walks` finds nothing; `pipeline/walks` unit test or one e2e case opens a walk with `back=javascript:1` and checks the link points at the site root (this is also A5).
- [ ] **A2. `?q=2.5` gives NaN match numbers** (Plan 2: `app/src/lib/filters.ts`, `parseFilters`). `q >= 1 && q <= 4` lets 2.5 through; no month has quarter 2.5, so the quarter average is 0/0. Fix: `Number.isInteger(q)`. Verify: a `filters.test.ts` case that `q=2.5` and `q=0` fall back to the default quarter.

**Should fix**
- [ ] **A3. `design:check` is not run by CI or deploy** (Plan 4 owns step contents: `.github/workflows/ci.yml`). The hard rule on raw hex and glyph icons is only enforced by a local `npm run check`. Fix: add `node scripts/check-design-rules.mjs` to the `app` job next to the CLAUDE.md check. `deploy.yml` also skips e2e and the CLAUDE.md check; decide whether that is intended and note it in `docs/DECISIONS.md`. Verify: a PR with a raw hex colour in `app/src` fails CI.
- [ ] **A4. Pipeline CI may depend on live servers** (Plan 4 / task 6: `pipeline/checks/test_advice.py`, `pipeline/advice.py`). `errors.md` records 8 errors from a 300 s `ReadTimeout` on `aqs.epa.gov`. Not confirmed that `advice.build()` still fetches live data. Fix: check what it downloads; if it uses the network, cache the EPA and DOT files or commit small fixtures (as for GHCN) and skip the network tests when offline. This is the "mark the network tests" line of task 6. Verify: `python -m pytest pipeline/checks` passes with the network off.
- [ ] **A5. No test for the walk Back-link rule** (Plan 3). It is inline script in a template, so nothing tests it. Fix: move the "accept only `#/`" check into a small function and test it. Done together with A1.
- [ ] **A6. Walk pages load maplibre from a CDN with no integrity hash** (Plan 3: `template.html:L162`, `maplibre-gl@4.7.1` from jsdelivr, while the app bundles its own copy). A CDN outage breaks all 21 walks, and changed CDN code would run on the site. Fix: add `integrity="sha384-..." crossorigin="anonymous"`, or better ship the file once in `walks/vendor/`. Verify: block jsdelivr in the browser and a walk still loads.

**Nice to have**
- [ ] **A7. The scrubber redoes the same work on every call** (task 7, Plan 1 owns `models/` use: `app/src/models/checkpoints.ts`). `positionAt` calls `stepsFor()` each time (smooths the whole profile, rebuilds every 10 m step); `timeAtWalked` calls `positionAt` 30 times per drag event. Fix: cache the two step lists per profile in a `WeakMap` inside `stepsFor`. Measure the scrubber before and after in the report; keep only if the trace shows a gain.

Left out: nothing else worth listing. Lean: no dead code measured by the audit (the dead exports are already task 2).

## Acceptance
`docs/work/OPTIMIZATION_REPORT.md` has before and after for every target; `npm run check`, `npm run e2e`, `verify:final` green on a clean clone; the live link is verified; `FINAL_REPORT.md` is saved.
