# Foliage season colours: per-walk plan (2026-12-09)

Numbers from `pipeline/walks/foliage.json` (`pipeline/walks/foliage.py`). Scope, decided by the user on 2026-12-09 (option b): land cover (NLCD 2021) and greenness (MODIS NDVI 2015 to 2024 without 2020) over each walk's **MID box**, the scene the page shows around the route, instead of a 300 m route corridor. Autumn was October here; since option 3 (below) it is each walk's own peak-colour date. The constants are unchanged. Rule and limits: `docs/WALKS.md`, "Season colours from foliage data". Nothing is applied yet: every walk still has its old summer/autumn look.

Columns: forest = NLCD forest + woody wetland; decid = deciduous + woody wetland + half of mixed; NDVI summer = mean Jul-Sep; alpha 0 = no overlay (grading only); tint hue = overlay colour family (summer tint is always muted olive green); band = 5th-95th pct elevation of forest pixels (corridor -> MID box); tiles = overlay seasons to draw from the walk's shipped tiles; size = MiB now -> after (budget 30).

| Walk | forest / decid | NDVI summer -> Oct (drop) | Summer alpha; grading | Autumn alpha; grading | Autumn tint hue | Band m (corridor -> MID) | Tiles | Size MB |
|---|---|---|---|---|---|---|---|---|
| angels_landing (hand-tuned, --force) | 0.404 / 0.011 | 0.35 -> 0.316 (0.096) | 0.087, band 1410-2160 m; sat +0.06, hue-rotate 8 | 0; sat +0.063, hue-rotate 0 | - | 1320-1670 -> 1410-2160 | summer (+0.35 MB) | 26.8 -> 25.3 |
| grand_canyon | 0.334 / 0.0 | 0.282 -> 0.29 (0.0) | 0; sat +0.051, hue-rotate 8 | 0; sat +0.06, hue-rotate 0 | - | 770-2120 -> 1840-2210 | none (text only) (+0.00 MB) | 26.3 -> 26.3 |
| north_cascades (hand-tuned, --force) | 0.347 / 0.02 | 0.506 -> 0.386 (0.237) | 0.178, band 820-1780 m; sat +0.081, hue-rotate 8 | 0; sat +0.065, hue-rotate 0 | - | 1090-1890 -> 820-1780 | summer (+2.97 MB) | 23.3 -> 22.8 |
| mount_washburn | 0.549 / 0.008 | 0.604 -> 0.472 (0.219) | 0.236, band 2370-2830 m; sat +0.094, hue-rotate 8 | 0; sat +0.062, hue-rotate 0 | - | 2670-3000 -> 2370-2830 | summer (+1.74 MB) | 7.1 -> 8.9 |
| fairy_falls_only | 0.275 / 0.039 | 0.586 -> 0.582 (0.007) | 0.225, band 2200-2480 m; sat +0.091, hue-rotate 0 | 0; sat +0.069, hue-rotate 0 | - | 2210-2280 -> 2200-2480 | summer (+1.19 MB) | 6.4 -> 7.6 |
| grinnell_glacier_overlook | 0.515 / 0.015 | 0.561 -> 0.333 (0.406) | 0.211, band 1500-2240 m; sat +0.088, hue-rotate 8 | 0; sat +0.064, hue-rotate 0 | - | 1490-1650 -> 1500-2240 | summer (+2.02 MB) | 11.2 -> 13.2 |
| highline_to_granite_park | 0.488 / 0.015 | 0.642 -> 0.423 (0.341) | 0.258, band 1110-2260 m; sat +0.099, hue-rotate 8 | 0; sat +0.064, hue-rotate 0 | - | 1820-2200 -> 1110-2260 | summer (+3.31 MB) | 16.6 -> 19.9 |
| half_dome | 0.563 / 0.004 | 0.508 -> 0.51 (0.0) | 0.18, band 1220-2480 m; sat +0.081, hue-rotate 8 | 0; sat +0.061, hue-rotate 0 | - | 1240-2290 -> 1220-2480 | summer (+0.93 MB) | 11.7 -> 12.6 |
| delicate_arch | 0.027 / 0.013 | 0.184 -> 0.187 (0.0) | 0; sat +0.04, hue-rotate 0 | 0; sat +0.063, hue-rotate 0 | - | 1310-1320 -> 1300-1560 | none (text only) (+0.00 MB) | 5.8 -> 5.8 |
| navajo_queens_garden | 0.551 / 0.005 | 0.317 -> 0.331 (0.0) | 0.068, band 2140-2520 m; sat +0.056, hue-rotate 8 | 0; sat +0.061, hue-rotate 0 | - | 2250-2440 -> 2140-2520 | summer (+0.14 MB) | 6.1 -> 6.3 |
| skyline_trail | 0.353 / 0.007 | 0.408 -> 0.378 (0.074) | 0.121, band 1160-1730 m; sat +0.068, hue-rotate 8 | 0; sat +0.062, hue-rotate 0 | - | 1590-1830 -> 1160-1730 | summer (+0.49 MB) | 7.7 -> 8.2 |
| mesa_arch | 0.041 / 0.0 | 0.186 -> 0.193 (0.0) | 0; sat +0.04, hue-rotate 0 | 0; sat +0.06, hue-rotate 0 | - | 1680-1880 -> 1420-1870 | none (text only) (+0.00 MB) | 4.1 -> 4.1 |
| cadillac_north_ridge | 0.641 / 0.293 | 0.816 -> 0.714 (0.125) | 0.3, band 30-300 m; sat +0.12, hue-rotate 8 | 0.051, band 30-300 m; sat +0.13, hue-rotate 0 | orange-red | 90-450 -> 30-300 | summer + autumn (+0.30 MB) | 7.2 -> 7.5 |
| inspiration_point | 0.253 / 0.014 | 0.423 -> 0.33 (0.22) | 0.13, band 2060-2830 m; sat +0.07, hue-rotate 0 | 0; sat +0.063, hue-rotate 0 | - | 2070-2260 -> 2060-2830 | summer (+0.52 MB) | 7.0 -> 7.5 |
| alum_cave_leconte | 0.976 / 0.363 | 0.835 -> 0.763 (0.086) | 0.3, band 960-1750 m; sat +0.12, hue-rotate 8 | 0; sat +0.147, hue-rotate 0 | - | 1200-1950 -> 960-1750 | summer (+2.29 MB) | 8.7 -> 11.0 |
| ryan_mountain | 0.0 / 0.0 | 0.158 -> 0.16 (0.0) | 0; sat +0.04, hue-rotate 0 | 0; sat +0.06, hue-rotate 0 | - | 1340-1640 -> 1280-1500 | none (text only) (+0.00 MB) | 4.2 -> 4.2 |
| general_sherman_tree | 0.667 / 0.006 | 0.628 -> 0.612 (0.025) | 0.25, band 1850-2510 m; sat +0.097, hue-rotate 8 | 0; sat +0.061, hue-rotate 0 | - | 2040-2170 -> 1850-2510 | summer (+0.77 MB) | 4.9 -> 5.6 |
| clingmans_dome | 0.994 / 0.416 | 0.851 -> 0.74 (0.13) | 0.3, band 1160-1830 m; sat +0.12, hue-rotate 8 | 0.076, band 1160-1830 m; sat +0.16, hue-rotate 0 | orange-red | 1840-2010 -> 1160-1830 | summer + autumn (+1.29 MB) | 4.2 -> 5.5 |
| emerald_lake | 0.522 / 0.015 | 0.514 -> 0.454 (0.117) | 0.183, band 2700-3290 m; sat +0.082, hue-rotate 8 | 0; sat +0.064, hue-rotate 0 | - | 2870-3170 -> 2700-3290 | summer (+0.71 MB) | 6.4 -> 7.1 |
| moro_rock | 0.505 / 0.013 | 0.647 -> 0.629 (0.027) | 0.261, band 1030-2270 m; sat +0.1, hue-rotate 8 | 0; sat +0.063, hue-rotate 0 | - | 1640-2000 -> 1030-2270 | summer (+1.15 MB) | 4.3 -> 5.4 |
| longs_peak | 0.566 / 0.014 | 0.486 -> 0.451 (0.072) | 0.167, band 2620-3350 m; sat +0.078, hue-rotate 8 | 0; sat +0.063, hue-rotate 0 | - | 2840-3350 -> 2620-3350 | summer (+1.80 MB) | 11.4 -> 13.2 |
| anhinga_trail | 0.27 / 0.21 | 0.501 -> 0.52 (0.0) | 0.176, band 0-0 m; sat +0.08, hue-rotate 0 | 0; sat +0.11, hue-rotate 0 | - | 0-0 -> 0-0 | summer (+0.18 MB) | 1.7 -> 1.8 |
| zion_narrows | 0.394 / 0.01 | 0.437 -> 0.379 (0.133) | 0.138, band 1570-2130 m; sat +0.072, hue-rotate 8 | 0; sat +0.062, hue-rotate 0 | - | 1410-1770 -> 1570-2130 | summer (+0.13 MB) | 8.3 -> 8.4 |

## What the data says (read before applying)

- **Autumn tint: 2 walks**, both orange-red (east of 100 W): **Clingmans Dome** (alpha 0.076; deciduous share 0.42 in the scene, NDVI 0.85 -> 0.74) and **Cadillac North Ridge** (alpha 0.051, just over the 0.05 floor). The route corridor had found none: Clingmans' summit ridge is spruce-fir, the hardwoods are on the slopes seen from it.
- **Alum Cave** is close (alpha 0.044: deciduous 0.36, drop only 0.09 by October, leaves fall in November) and stays grading only. Every western walk has deciduous share <= 0.04 (aspen and cottonwood stands are too small for NLCD at this scale), so none gets a yellow tint.
- **Summer tint: 19 walks** (light olive green, alpha 0.07 to 0.3). None for Grand Canyon, Delicate Arch, Mesa Arch, Ryan Mountain (desert, NDVI < 0.3). Navajo Loop now gets a faint one (0.068).
- **The wider box changes `band_m`** on almost every walk, mostly wider and often lower (it now includes valley forest seen from the trail): e.g. Clingmans 1840-2010 -> 1160-1830, Highline 1820-2200 -> 1110-2260, Moro Rock 1640-2000 -> 1030-2270, Grand Canyon 770-2120 -> 1840-2210. Same rule (5th-95th percentile of forest pixel elevations).
- **Western October drops are snow and curing grass, not leaves** (Grinnell 0.41, Highline 0.34): they score nothing because the deciduous share is near 0, as intended.
- **Hand-tuned walks:** Angels Landing and North Cascades keep their tuned looks (amber autumn, red heather) unless the team decides otherwise; the rule would give both a summer tint and no autumn tint (`--force`).
- **Size:** all within 30 MB. Largest additions: Highline +3.3 MB (to 19.9), Alum Cave +2.3, Grinnell +2.0, Longs Peak +1.8, Mount Washburn +1.7.

## Apply procedure (one walk per agent run)

1. `python3 pipeline/walks/apply_foliage.py <id> --check` (text only) shows what differs.
2. `.venv/bin/python pipeline/walks/apply_foliage.py <id> --dry-run` draws the tiles in memory and prints alpha, band, paint and the size before/after; it writes nothing and stops if the budget would be exceeded.
3. `.venv/bin/python pipeline/walks/apply_foliage.py <id>` writes `walks/<id>/season/{summer,autumn}/12/*.webp` (lossless, from the walk's own `img/12` and `dem/12`,`dem/13`; no download, no s2/s3), patches only the summer/autumn entries of the page's `SEASONS` line, the kit config and the spec flag. `--force` only for angels_landing and north_cascades after a team decision.
4. `python3 pipeline/walks/apply_foliage.py <id> --check` must say `matches foliage.json`; `python3 pipeline/walks/build_walk.py --verify-all` must pass; `python3 -m unittest discover -s pipeline/walks`.
5. Screenshots: serve the repo root on a free port (not 4173, 5199, 5301, 5321, 4393, 5391), e.g. `python3 -m http.server 5471`, open `walks/<id>/index.html?season=summer` and `?season=autumn` with reduced motion, and capture a near position (first stop) and a far one (last stop) in each season. Compare summer vs autumn and against the previous look; keep tints light (kit LESSONS_LEARNED 11).
6. Tick the walk below and note anything odd in its `BUILD_REPORT.md`.

Status: none applied (angels_landing, grand_canyon, north_cascades, mount_washburn, fairy_falls_only, grinnell_glacier_overlook, highline_to_granite_park, half_dome, delicate_arch, navajo_queens_garden, skyline_trail, mesa_arch, cadillac_north_ridge, inspiration_point, alum_cave_leconte, ryan_mountain, general_sherman_tree, clingmans_dome, emerald_lake, moro_rock, longs_peak, anhinga_trail, zion_narrows).

## Applied 2026-12-09
The 19 walks above (all but the hand-tuned angels_landing and north_cascades, and the removed anhinga_trail and cadillac_north_ridge) are applied.
Added after the hike swap, same rule: old_rag (summer 0.30, autumn 0.089 orange), santa_elena_canyon (grading only),
garfield_peak (summer 0.145). Rows above for the two removed walks are historical.

## Autumn at each place's own peak-colour dates (2026-12-09, option 3)
Autumn is no longer October: the drop is measured at the walk's typical peak-colour date, midway between MODIS MCD12Q2 MidGreendown and Dormancy (rule in `docs/WALKS.md`). Constants unchanged. Untinted autumns are no longer graded more saturated than summer. Applied to the walks marked "applied"; angels_landing and north_cascades stay hand-tuned.

| Walk | Window (MidGreendown - peak - Dormancy) | NDVI drop Oct -> peak | Autumn alpha | Tint | Status |
|---|---|---|---|---|---|
| old_rag | Oct 13 - Oct 29 - Nov 14 | 0.076 -> 0.223 | 0.089 -> 0.26 | orange-red | applied (+0.5 MB, 9.2 MB) |
| clingmans_dome | Oct 1 - Oct 17 - Nov 1 | 0.13 -> 0.135 | 0.076 -> 0.079 | orange-red | applied |
| alum_cave_leconte | Sep 28 - Oct 15 - Nov 1 | 0.086 -> 0.086 | 0 (0.044 < 0.05 floor) | none | applied: autumn saturation 0.147 -> 0.12 (= summer) |
| grand_canyon, delicate_arch, navajo_queens_garden, mesa_arch, ryan_mountain, santa_elena_canyon | no MCD12Q2 cycle: October | unchanged | 0 | none | applied: autumn saturation capped at summer (text only) |
| angels_landing | no cycle: October | unchanged | 0 | - | hand-tuned, not applied (rule would cap saturation 0.063 -> 0.06) |
| others | windows Sep 29 to Oct 19 where found | lower or equal | 0 | - | unchanged (deciduous share <= 0.04) |
