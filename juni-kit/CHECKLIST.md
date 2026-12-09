# Acceptance checklist: Juni on one walk

Walk id: ____________  Hike id: ____________  Date: ________  By: ________  `JUNI_VERSION`: ____________

**Before**
- [ ] `juni-rollout-preflight.mjs <walk_id>` exit 0; every warning copied into the report
- [ ] `patch_walk_juni.py <walk_id> --dry-run` says `[would]` or `[ok]` (not DIFFERS, not MISSING)

**Patch**
- [ ] `patch_walk_juni.py <walk_id>` says `[patched]` or `[ok]`
- [ ] `--check` prints the shared script version and `[ok] <walk_id>`, exit 0
- [ ] `git status` shows only `walks/<walk_id>/index.html` changed by this walk

**Verify** (own server on 127.0.0.1, own port, stopped afterwards)
- [ ] `verify-juni-walk.mjs` last line `PASS <walk_id>` (desktop 1400x800 and phone 390x844)
- [ ] `0_trailhead.png`: on the trail, 20 to 90 px, feet on the ground
- [ ] `2_stop.png`: bubble with the stop's title, card text still readable
- [ ] `7_last_before_end.png` no bubble; `8_end.png` last bubble, HUD at the full distance
- [ ] `5_landed.png`: landed on the trailhead with "Teleported in!"
- [ ] `9_phone_end.png`, `10_phone_stop.png`: bubble entirely on screen
- [ ] per-walk exceptions from the preflight looked at (RUNBOOK section 7) and reported
- [ ] own server stopped (its pid only)

**Last (lead)**
- [ ] `juni-teleport.mjs add <hike-id>` then `check` says ok
- [ ] end to end on a desktop: hike page, click "Walk this trail in 3D", teleport, "Landed!", scroll to the end
- [ ] `STATUS.md` row ticked (and `docs/juni/ROLLOUT.md` checklist)
- [ ] nothing committed without the user
