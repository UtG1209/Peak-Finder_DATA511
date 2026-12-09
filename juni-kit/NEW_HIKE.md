# Juni for a brand-new hike (e.g. Old Rag)

A new hike gets Juni as the last part of building its walk. The hike itself (data gate, pipeline, `hikes.json`) and its
walk come first and are not part of this kit: `CLAUDE.md` sections 1 and 6, `docs/WALKS.md`. Going beyond the 23 hikes
needs the team's OK (CLAUDE.md hard rule 1).

## Order
1. The hike passes the data gate and is in `app/public/data/hikes.json` through the pipeline (never by hand).
2. Build the walk **with `--juni`**:
   ```bash
   cd "<REPO>" && python3 pipeline/walks/build_walk.py <trail_id> --hike-id <hike-id> --plan     # read the plan; F1 is the Juni step
   cd "<REPO>" && python3 pipeline/walks/build_walk.py <trail_id> --hike-id <hike-id> --juni
   ```
   Steps A to E run as always. Then **F1 Juni** runs `patch_walk_juni.py` on `walks/<walk_id>/index.html` and the Juni
   preflight, and prints the two next commands. Expect `[ ok ] F1 Juni (only with --juni): patched (shared script <version>); preflight ok, review its WARNINGS above`.
   F1 is never a `[FAIL]`: a page the patch cannot take prints `[warn] F1 ... DIFFERS, page left alone: ...` and the
   build still finishes (then STOP for Juni and report, `PITFALLS.md` #11).
   Built without `--juni`? The build ends with a reminder; run `python3 pipeline/walks/patch_walk_juni.py <walk_id>`
   and carry on at step 3 (`<walk_id>` is the trail id unless you passed `--walk-id`).
3. Verify, look at the screenshots: `SKILL.md` Steps 4 to 7 (or `RUNBOOK.md` 3 to 5).
4. Only after `PASS`: `cd "<REPO>" && node scripts/juni-teleport.mjs add <hike-id>`, then `... check`.
5. Record: add a row to `STATUS.md` (and to `docs/juni/ROLLOUT.md`'s checklist).
6. Make the hero clip as for any walk (`docs/WALK_CLIPS.md`); clips are recorded with Juni on the page only if the
   team decides so (today's 23 clips were recorded without her).

## Every file touched for a new hike's Juni
| file | by | change |
|---|---|---|
| `walks/<walk_id>/index.html` | `build_walk.py --juni` (F1) or `patch_walk_juni.py` | 4 hooked lines + the `<!-- walk juni -->` block |
| `app/public/juni/lines.json` | `juni-teleport.mjs add` | the hike id appended to `teleportHikes` (one line) |
| `juni-kit/STATUS.md` | you | one row |
| `docs/juni/ROLLOUT.md` | you | one checklist row |
Nothing else: `walks/_shared/juni/`, `juni.js` settings, `FIRST_PERSON_WALKS`, the app code and the trail-kit
template stay as they are. Juni's wording needs no change (no per-hike lines).

## Why the trail-kit template is not patched
`pipeline/trail_kit/template/template.html` is left plain on purpose:
- the patch is the single switch for Juni: `--check` finds stale pages by `JUNI_VERSION`, `--remove` takes her off,
  and every walk, old or new, gets the same four lines from the same code;
- a template copy would freeze one `juni.js?v=` into every page built from it, and the kit template is shared trail-kit code (`CLAUDE.md` section 8);
- a walk with Juni must pass the browser check before its hike gets the teleport, which a template cannot do.
`build_walk.py --juni` gives new walks the same result with none of those risks.
