---
name: juni-walk
description: Add the Juni 3D explorer (scroll-walking character, checkpoint comic bubbles, scroll hold, third-person camera) to one or more Peak Findr walk pages, and verify it. Use when asked to "add Juni to <walk>", "roll Juni out", or to run it for several walks with subagents.
---

# juni-walk

Read `docs/JUNI.md` first (what Juni is, files, limits). Everything is one shared script; per walk it is a text patch plus a browser check. Never re-run the trail kit's tile steps, never hand-edit `app/public/data/*.json`, never touch `app/` or `CLAUDE.md` unless the user asks, no AI or co-author lines in commits.

## One walk
1. `python3 pipeline/walks/patch_walk_juni.py <walk_id> --dry-run`. If it says DIFFERS, stop and report: do not edit the page by hand.
2. `python3 pipeline/walks/patch_walk_juni.py <walk_id>` then `... --check` (must exit 0).
3. Serve walks: `cd walks && python3 -m http.server <free port>` (use a port not used by another subagent; never stop servers you did not start).
4. `node scripts/verify-juni-walk.mjs <walk_id> --base http://localhost:<port> --out <scratch dir>/<walk_id>` (Playwright from `app/node_modules` or `PLAYWRIGHT_DIR`). All lines must say ok.
5. Open `2_stop.png` and `1_walk.png`: Juni must be visible on the trail, correct size, bubble readable at the stop. Check that the camera zoom still suits that walk (very long or very short trails); report, do not tune settings per walk without asking.
6. Report: walk id, patch result, verify result, anything odd. Do not commit.

## Batches (only when the user says to roll out)
- Take the unpatched ids from `python3 pipeline/walks/patch_walk_juni.py --all --dry-run`.
- Spawn at most **5 subagents at a time**, one walk each, each running the "One walk" steps with its own server port (5311 to 5315) and its own scratch folder. Wait for the batch before starting the next.
- Subagents must not edit `walks/_shared/juni/`, the patch script, or each other's walks. If a walk needs a code change, they report it and stop.
- Never run the 5 browser checks heavier than 5 at once: software-rendered Chromium overloads the machine (an earlier 23-way clip run did).
- After all batches: `python3 pipeline/walks/patch_walk_juni.py --all --check`, `python3 pipeline/walks/test_patch_walk_juni.py`, list per-walk results, and check the walks folder size budget (`python3 pipeline/walks/build_walk.py --verify-all`). Then ask the user before committing, updating `docs/JUNI.md` status and `CLAUDE.md` (section 8 patch list).

## Not in scope
First person (demo on mount_washburn only, see `docs/JUNI.md`), re-recording hero clips, changing Juni's look or size.
