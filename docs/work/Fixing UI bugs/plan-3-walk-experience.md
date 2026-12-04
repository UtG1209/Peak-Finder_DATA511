# Fix 3: 3D trail-walk layout and direct navigation

**Estimate: 8 hours.** Area: Plan 3 (3D walks). Target branch for this planning set: `plan2-explore`.
**Owns:** the shared walk page template, the walk-layout patch/runbook, and all built pages listed in `walks/manifest.json` (currently 23).
**Coordinate:** the app-side Hike entry/return overlays are handled by [plan 2](plan-2-hike-detail.md); this plan handles overlays inside walk pages.
**Do not touch:** trail routes, elevation/profile data, terrain or season tiles, or the Hike-page layout. Never rerun trail-kit tile steps on finished walks.

## Decisions

- On desktop, use a two-column layout: Peak Finder / Trail Walk identity, hike details, and walk controls on the left; the 3D scene and elevation display on the right.
- On phones, stack the left-side content first, then the 3D scene, then elevation. Do not require horizontal scrolling.
- Remove clouds both ways: remove the arrival cloud intro and the cloud Back overlay from every walk. The Hike plan removes the app-side entry and reverse-return overlays. Keep the Back link, target route, chosen season, and Hike scroll restoration.
- Keep existing walk functionality, including season choices, camera controls, checkpoints/elevation, credits, and the walk’s return link. Do not change imagery, route data, or tile assets.

## Tasks

### 1. Update the shared walk layout and cloud behavior

- [ ] Update `pipeline/trail_kit/template/template.html` so future walks use the agreed desktop columns and phone stacking order.
- [ ] Remove `cloudIntro`, `backTransition`, and their scripts/styles from the template. Keep direct load, `?season=`, and the normal Back link.
- [ ] Update `pipeline/walks` text/layout patch tooling and its tests so the change applies to already-built walks without rerunning s2/s3 or any terrain/season tile step.
- [ ] Update or retire `pipeline/walks/share_clouds.py` so future builds no longer copy cloud assets. Remove `walks/_shared/clouds/` only after a repository-wide reference check confirms no remaining consumers; keep all other walk assets and credits.
- [ ] Verify: `python3 -m pytest pipeline/walks` and `python3 pipeline/walks/build_walk.py --verify-all`.

### 2. Patch every existing walk

- [ ] Apply the shared layout and cloud removal to all 23 entries in `walks/manifest.json`, including the three legacy pages. Use a repeatable patch script or shared template output; do not hand-edit tile directories.
- [ ] Preserve season initialization, season switching, route/camera behavior, photos, credits, and Back navigation.
- [ ] Verify: automated checks confirm no walk page references cloud overlays/assets and every manifest walk retains its season selector, elevation display, credits, and Back link.

### 3. Verify responsive layout and navigation

- [ ] Add browser coverage for representative short, long, and legacy walks at desktop and phone widths; also smoke-check all manifest paths for the expected left/right desktop structure and phone stack order.
- [ ] Confirm the 3D scene and elevation remain visible and usable, with no overlapping controls or horizontal page scroll on phones.
- [ ] Confirm a walk opens directly from its URL with the requested season, and Back returns to the Hike page without a cloud effect.
- [ ] Update CLAUDE.md’s 3D trail-walk description and `docs/WALKS.md` to describe the new layout and direct, cloud-free navigation.
- [ ] Verify: walk browser specs, `python3 pipeline/walks/build_walk.py --verify-all`, and `npm run e2e`.

## Acceptance

All 23 walks show the same desktop left-controls/right-scene-and-elevation arrangement and stack cleanly on phones. No entry or return clouds remain in walk pages; season selection, terrain, elevation, credits, and Back navigation still work. No walk tile data is regenerated, and all walk verification and browser checks pass.
