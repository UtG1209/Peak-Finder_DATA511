# Status: Juni on the walks

Update a row after each walk (patched = `patch_walk_juni.py --check` ok; verified = `PASS` with the date; teleport =
the hike id is in `teleportHikes`, added last). Re-derive any time:
```bash
cd "<REPO>" && python3 pipeline/walks/patch_walk_juni.py --all --check     # [ok] = patched and current
cd "<REPO>" && node scripts/juni-teleport.mjs check                         # the teleport ids
```

| walk id | hike id | patched | verified | teleport | notes |
|---|---|---|---|---|---|
| angels_landing | angels-landing | yes | PASS 2026-12-09 | yes | |
| grand_canyon | bright-angel-trail | yes | PASS 2026-12-09 | yes | |
| north_cascades | cascade-pass-sahale | yes | PASS 2026-12-09 | yes | |
| mount_washburn | mount-washburn | yes | PASS 2026-12-09 | yes | |
| fairy_falls_only | fairy-falls-grand-prismatic | yes | PASS 2026-12-09 | yes | |
| grinnell_glacier_overlook | grinnell-glacier | yes | PASS 2026-12-09 | yes | |
| highline_to_granite_park | glacier-highline | yes | PASS 2026-12-09 | yes | |
| half_dome | half-dome | yes | PASS 2026-12-09 | yes | |
| delicate_arch | delicate-arch | yes | PASS 2026-12-09 | yes | |
| navajo_queens_garden | navajo-loop-queens-garden | yes | PASS 2026-12-09 | yes | |
| skyline_trail | skyline-trail | yes | PASS 2026-12-09 | yes | |
| mesa_arch | mesa-arch | yes | PASS 2026-12-09 | yes | |
| cadillac_north_ridge | cadillac-north-ridge | yes | PASS 2026-12-09 | yes | |
| inspiration_point | inspiration-point | yes | PASS 2026-12-09 | yes | |
| alum_cave_leconte | alum-cave-leconte | yes | PASS 2026-12-09 | yes | |
| ryan_mountain | ryan-mountain | yes | PASS 2026-12-09 | yes | |
| general_sherman_tree | general-sherman-tree | yes | PASS 2026-12-09 | yes | |
| clingmans_dome | clingmans-dome | yes | PASS 2026-12-09 | yes | |
| emerald_lake | emerald-lake | yes | PASS 2026-12-09 | yes | |
| moro_rock | moro-rock | yes | PASS 2026-12-09 | yes | |
| longs_peak | longs-peak | yes | PASS 2026-12-09 | yes | |
| anhinga_trail | anhinga-trail | yes | PASS 2026-12-09 | yes | |
| zion_narrows | zion-narrows | yes | PASS 2026-12-09 | yes | |

1 of 23 walks have Juni (2026-12-09). New hikes add a row (NEW_HIKE.md).
