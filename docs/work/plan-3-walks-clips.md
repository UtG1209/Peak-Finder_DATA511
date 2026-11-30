# Plan 3: hero clips for every walk, walk template fixes, walk size

**Estimate: 24 hours (a good share is machine time while clips render).** Language: Python, a little JavaScript and HTML in walk pages. Keys: none. Spec: `ui-design-plan.md` (hero clip contract) and `docs/WALKS.md`.
**You own:** `walks/**`, `pipeline/walks/**`, `docs/WALKS.md`, `docs/WALK_CLIPS.md`, `app/public/clips/**`, the walks copy step in `app/vite.config.ts`, the walks part of `scripts/check-budget.mjs`, CLAUDE.md sections 8 and the "3D trail walk" subsection.
**Do not touch:** the Hike page code (Plan 1 reads your clips), data files, other screens. Never re-run the trail kit's tile steps (s2, s3) on a finished walk (CLAUDE.md rule).
**Waits:** none. Plan 1 task 2 can use a hike's still photo until its clip exists.
**Branch:** `plan-3/walks-clips`.

## How the clips are made (already proven)
An Opus subagent recorded the real Angels Landing walk page headless in Chromium (software WebGL), hid the walk's own cards, HUD and buttons, captured 192 frames after terrain tiles loaded, and encoded an 8 s, 780x800 loop with ffmpeg: WebM 760 KB, MP4 872 KB. That method becomes `pipeline/walks/make_clip.py` and the runbook `docs/WALK_CLIPS.md`, written so a fresh subagent can make a clip from the runbook alone (task 1 checks that).

## Task 1: adopt the script and prove the runbook (3 h)
- [ ] Review `pipeline/walks/make_clip.py` and `docs/WALK_CLIPS.md` (written by the Opus agent on 2026-11-30). Run them yourself for three hikes of different shape (a loop, an out-and-back, a stair trail). Fix anything unclear in the runbook.
- [ ] Test first: `pipeline/walks/test_make_clip.py` covers the pure parts (hike id to walk folder through `walks/manifest.json`, size limit failure, output names, loop closure check on the frame list); the browser part is a manual step in the runbook.
- [ ] Verify: three clips exist, each 8 s, no audio, at most 1.5 MB, seamless loop (first and last frame differ by less than a set threshold, check by extracting frames).

## Task 2: batch the remaining clips with subagents (8 h wall, little of your own time)
- [ ] For the 21 walks in `walks/manifest.json` minus the ones made in task 1, launch fresh subagents four at a time (software WebGL is CPU heavy), each with the PROMPT TEMPLATE from `docs/WALK_CLIPS.md` and one hike id. Collect path, size and the agent's note on what it saw.
- [ ] Contact sheet: for each clip extract 6 frames into one image (`docs/design/clips/<id>.jpg`, local) and look at all 21: blank terrain, missing tiles, chrome left in, jump at the loop, a boring stretch are rejects; rerun those with another stretch.
- [ ] Verify: 21 hikes each have `.webm`, `.mp4` and a poster `.jpg` in `app/public/clips/`; none over 1.5 MB; total under 40 MB.

## Task 3: `clips.json` and the budget (2 h)
- [ ] Generate `app/public/clips/clips.json` (hike id to byte sizes) from the folder; `make_clip.py` updates it.
- [ ] Test first: `scripts/check-budget.mjs` fails when a clip is over 1.5 MB, when a hike in the manifest has no clip, or when a clip exists for a hike without a walk; and still fails if anything from `walks/` is referenced by the entry chunk.
- [ ] Verify: `node scripts/check-budget.mjs` green; `npm run verify:final` still passes the Plan 3 checks.

## Task 4: walk template fixes (4 h)
- [ ] The Back button reads "Back toHalf Dome..." (missing space) on every walk; the strip's end label overlaps the distance on short walks. Fix in the template (`pipeline/trail_kit` or `pipeline/walks` whichever generates it) and in the 21 built pages without re-running tile steps (text and CSS patch only, as `patch_legacy_navigation.py` did for the legacy three).
- [ ] Test first: `pipeline/walks/test_build_walk.py` asserts every walk's Back label has a space after "to" and the strip label CSS rule exists; run `python3 pipeline/walks/build_walk.py --verify-all`.
- [ ] Verify: open three walks (short, long, legacy) at 1440 and 390 px and check both fixes.

## Task 5: legacy walks size (4 h; decision G6 in `whats-left.md`)
- [ ] `north_cascades` (40 MB), `angels_landing` (37 MB), `grand_canyon` (33 MB) are over the 30 MB rule. If the decision is to optimize: lossless re-optimization of PNG and JPEG tiles, dedupe tiles shared between seasons, drop zoom levels nobody reaches, keep a before and after listing in `walks/<id>/BUILD_REPORT.md`. Never re-run s2 or s3. If the decision is to accept: record it in `docs/DECISIONS.md` and drop the legacy exemption wording.
- [ ] Verify: sizes under 30 MB; the three walks still open with four seasons and their credits; the walk Back button works.

## Task 6: stop shipping build files, dedupe clouds (1.5 h)
- [ ] `app/vite.config.ts` copies the whole `walks/` folder. Filter out `BUILD_REPORT.md` and `.optimized.json` (39 files) from `dist/walks`. Check whether `walks/angels_landing/clouds/*.webp` duplicates `walks/_shared/clouds/*.webp`; if the walk page can point at the shared copy, remove the duplicate.
- [ ] Verify: `npm run build`, then `ls dist/walks/*/BUILD_REPORT.md` finds nothing and all 21 walks still load in `vite preview` under the Pages base path.

## Task 7: docs and CLAUDE.md (1.5 h)
- [ ] `docs/WALKS.md` gains the clip step as step D5 (remove the fake-data step D4 together with Plan 4 task 4: coordinate who edits that file: you own it, Plan 4 sends you the line to delete). CLAUDE.md section 8 gets one line on clips.
- [ ] Verify: `npm run docs:check` green.

## Acceptance
21 clips and posters, all under budget, loops seamless, `clips.json` and the budget check green, walks fixed, `dist/walks` has no build files, a fresh verifier agent follows `docs/WALK_CLIPS.md` for one hike it has not seen and gets a valid clip.
