# Plan 2 — remaining work

Status note as of 2026-12-03. The implementation branch is `plan2-explore`; the worktree changes are not committed.

See the [Plan 2 brief](plan-2-explore-about.md) for the full scope and acceptance criteria.

## Still to do

### Design decisions

- Review the About and app States mockups in `docs/design/about/canvas-v1/` and `docs/design/states/canvas-v1/`.
- Record a dated selection and any rejected alternatives for each page in `docs/design/ui-decisions.md`. The Explore guided-start choice A is already recorded.

### Explore acceptance

- Compare the full map, rail, list, selected tile and 3D dashboard against their chosen mockups at 1440×900 and 390×800 in both themes; fix any remaining visual differences.
- Have a fresh reviewer click through every Explore control and record that no controls are dead.

### About page

- Build the approved About design with dated source links, the computed worked example, cost source details, time methodology, and the accepted limits from `docs/work/whats-left.md` section C.
- Wait for Plan 4's real-price work and data-limit decisions before finalizing price and limits content.
- Keep the work-in-progress notice while `meta.fake` is true. Remove it and `.about-notice` in the same merge window as Plan 4's fake-data banner removal.
- Add About checks for source links and dates, content accuracy, and removal of “sample” and “placeholder” wording after the fake-data transition.

### App states

- Apply the approved design to loading, failed-data, unknown-hike, no-match, no-city, and missing-factor states in both themes.
- Make the failed-data state show a concise message, Retry, and a working About link even when the dataset failed to load.
- Add browser coverage for a failed data request and retry, plus an unknown `/#/hike/xyz` route showing the friendly page.

### Final sweep and delivery

- Update `CLAUDE.md` About and repo-state descriptions after implementation.
- After Plan 4's fake-data transition, scan every screen for user-visible “sample” or “placeholder” wording and remove any remaining instances.
- Run the full `npm run check` and `npm run e2e`; review axe, keyboard, phone, tablet, and both-theme screenshots.
- Get the fresh Explore and About control review, then commit the mockups and implementation on `plan2-explore`.
- Configure an upstream for `plan2-explore` before pushing.

## Already implemented and checked

- Explore guided-start option A: right-side desktop card and lower phone card, with a regression check for visible pins and the `go=1` URL state.
- Photo-first hike tile, phone photo panel and 3D badge, placeholder-author branch removal, and 3D dashboard restyle/layout fix.
- Stale “40 hikes” comment fixed; `CLAUDE.md` Explore guide description updated.
- Latest checks: `npm run check` passed with 383 tests; `npm run e2e` passed with 99 passed and 25 skipped. The final full checks must be rerun after the remaining work.
