# Work plans (round 2, 2026-11-30)

Start here. Finished plans are in `Old Plans/` (lane briefs, design track, the 23-hike plans 1 to 6 and 5b, reference only). Open items that no plan owns yet: `follow-ups.md`.

| File | What |
|---|---|
| `whats-left.md` | Everything still open, with the plan that takes each item and the decisions the team must make first |
| `ui-design-plan.md` | How every page should look and move, the hero clip contract, the process for page designs |
| `plan-1-hike-page.md` | Build the Hike page v6 (24 h) |
| `plan-2-explore-about.md` | Redesign and build Explore, About and the states (24 h) |
| `plan-3-walks-clips.md` | Loop clips for all 21 walks, walk fixes, walk size (24 h) |
| `plan-4-data-cleanup.md` | Real prices, data decisions, flip `meta.fake`, cleanup, README rewrite (25 h) |
| `plan-5-optimization.md` | Optimize everything, then the release sweep (24 h) |
| [Explore fixes](Fixing%20UI%20bugs/plan-1-explore.md) | Explore result ranking, map navigation, and map clarity fixes |
| [Hike detail fixes](Fixing%20UI%20bugs/plan-2-hike-detail.md) | Hike detail chart/stop fixes and monthly cost line chart (depends on monthly cost data) |
| [3D walk fixes](Fixing%20UI%20bugs/plan-3-walk-experience.md) | 3D walk layout and cloud-transition removal across all walks |

Related runbooks: `docs/WALK_CLIPS.md` (how a clip is made, for a subagent), `docs/WALKS.md` (walks), `docs/design/ui-decisions.md` (local design decisions).

The three `Fixing UI bugs/` plans record the decisions from the page review. Their scopes map to the existing Explore, Hike-page, and 3D-walk ownership areas. Plan 2 includes monthly cost source research; its chart stays out until exact monthly prices cover the selected 2015–2024 period (excluding 2020).

## Keeping the five plans the same size
Each plan is estimated at about 24 hours, and each has the same shape: a fast first task that unblocks others, the main build, a verification sweep. The estimates are in each plan's headings. Two things stop one plan finishing long before the others:
1. **Overflow queue.** Whoever has all boxes ticked and green takes the next item here, top first, and writes their name and the date next to it. Do not start an item someone else has claimed.

| # | Item | Size | Claimed by |
|---|---|---|---|
| O1 | Stop photos for the trail chart of the priority hikes (66 stops have none; Commons open licences only) | 4 h | |
| O2 | Contrast, phone and tablet sweep of every page in both themes with fixes (not Hike or Explore files owned by an open plan) | 3 h | |
| O3 | Advice cards computed, not hard-coded (the Las Vegas fare card in `pipeline/advice.py`) | 2 h | |
| O4 | Profiles: start points of Fairy Falls and Grinnell at the new trailheads; source of the four profiles with no lane2 file | 2 h | |
| O5 | Second clip stretch for the three featured hikes (a different part of the route) | 2 h | |
| O6 | Larger hero photos: the current ones are 878 px wide and look soft on large screens; source bigger open-licence Commons versions (same licence rules, credit kept) for the 23 hikes and convert with `photos.py` | 3 h | |

2. **Work that waits is not counted as idle.** Plan 1 task 5 waits for Plan 4 task 1, Plan 2 task 5 for Plan 4 task 1, Plan 5 tasks 7 and 8 for plans 1 to 3. Each waiting task is last in its plan on purpose, so the plan keeps working until the data lands. Plan 4 task 1 is the first thing Plan 4 does.

## Who owns which files (no overlap, so plans can run in parallel)
| Area | Owner |
|---|---|
| `app/src/screens/Hike/**`, `components/charts/**`, `hike.css`, `when.css`, `hero.css`, "Hike v6" block in `tokens.css` | Plan 1 |
| `app/src/screens/Explore/**`, `About/**`, other `components/**`, `explore.css`, `about.css`, `map.css`, `view3d.css`, `base.css`, base of `tokens.css` | Plan 2 |
| `walks/**`, `pipeline/walks/**`, `app/public/clips/**`, `docs/WALKS.md`, `docs/WALK_CLIPS.md`, the walks copy in `vite.config.ts`, clip and walk budget checks | Plan 3 |
| `pipeline/**` (rest), `app/public/data/**` via the pipeline, `scripts/**`, `.github/` steps, `docs/*.md`, `lib/` and `models/` dead code, CLAUDE.md sections 0, 4, 6, 7, 9 | Plan 4 |
| `vite.config.ts` (bundle), `index.html`, fonts, `Photo.tsx`, `photos.py`, `app/public/photos/**`, CI timing, `check-budget.mjs`, the two reports | Plan 5 |

CLAUDE.md section 2 and 8 are split by subsection: Plan 1 "Hike page", Plan 2 "Explore" and "About", Plan 3 "3D trail walk" and section 8. A shared file needing a change from a non-owner: send the owner a PR comment with the exact line.

## Contracts between plans
- **Clips:** `app/public/clips/<hike-id>.webm|.mp4|.jpg` and `clips.json` (made by Plan 3, read by Plan 1). Details in `ui-design-plan.md`.
- **Photos:** every photo goes through `<Photo>` (Plan 5 task 0, merged in its first hour, used by Plans 1 and 2).
- **Real prices:** values and sources in `cost.json` and `meta.cost_sources` (Plan 4 task 1), shown by Plan 1 (cost section) and Plan 2 (About). No data shape changes (CLAUDE.md section 4); the average driving speed is computed in the browser from `drive_mi / drive_hr`.
- **`meta.fake`:** Plan 4 flips it and deletes `FakeBanner`; Plan 2 deletes the About notice in the same merge window.
- **Tokens:** `tokens.css` has two marked blocks, "Hike v6" (Plan 1) and the base (Plan 2). Nothing else is added without telling Plan 2.

## Git order (do this once before the plans start)
1. Merge `docs-old-plans` and this folder's new files (branch `new-plans`) into `main` through one PR.
2. Merge the Hike table removal (branch `remove-checkpoint-table`, stashed work) into Plan 1's branch as its task 1.
3. Each plan works on its own branch from the updated `main`, small PRs, `npm run check` green before each. Commit messages carry no AI or co-author line (CLAUDE.md rule, commit-msg hook).

## How to write a plan
One file per plan: owner, estimate, files owned and not, what it waits for, tasks as checkboxes each ending in a verification command, an acceptance paragraph. Say what the next person cannot guess (names, paths, values, the test that proves it).
