# Runbook: Juni on one walk, end to end

For a person at a terminal (an agent follows `SKILL.md`, which has the same steps with every expected output and
STOP rule). Open a terminal in the repo root once; every command below runs from there. Look up the walk id and hike
id in `STATUS.md`. Allow about 10 minutes per walk, 2 to 5 of them in the browser check.

## 1. Preflight
```bash
node scripts/juni-rollout-preflight.mjs <walk_id>
```
One table row and a list of warnings. `exit 1`/`BLOCKED` means stop. Warnings are things to look at later (section 7).

## 2. Patch, then check
```bash
python3 pipeline/walks/patch_walk_juni.py <walk_id> --dry-run    # [would] ... or [ok]; [DIFFERS] = stop, never edit by hand
python3 pipeline/walks/patch_walk_juni.py <walk_id>              # [patched] <walk_id>
python3 pipeline/walks/patch_walk_juni.py <walk_id> --check      # shared script version: ... then [ok] <walk_id>
```
The patch changes four lines of the page's own script (each a no-op without Juni) and adds one marked block before
`</body>` that loads `../_shared/juni/three.min.js` and `../_shared/juni/juni.js?v=<version>`. `--remove` undoes it.

## 3. Serve
```bash
mkdir -p "$TMPDIR/juni-check/<walk_id>"
python3 -m http.server 5311 --bind 127.0.0.1 --directory walks     # leave it running; a second terminal for the rest
```
Open `http://127.0.0.1:5311/<walk_id>/index.html?season=summer` in your own browser too: Juni falls from the sky onto
the trailhead, says "Teleported in!", and walks when you scroll.

## 4. Verify (desktop and phone)
```bash
node scripts/verify-juni-walk.mjs <walk_id> --base http://127.0.0.1:5311 --out "$TMPDIR/juni-check"
```
26 checks on a walk whose last stop is at the end (Anhinga: 2 min 40 s): the scroll hold (monotonic, ends exactly at the trail length), the bubble at every stop and
nowhere else, no flicker, bubble inside the screen at 1400x800 and 390x844, Juni 20 to 90 px tall, pitch capped at 68,
turning round, the camera buttons, the last stop hidden until the very end, the arrival (with and without the hike
page's flag, ended by scrolling, ends by itself, reduced motion), no console errors. The last line is `PASS ...` or
`FAIL ...`. Stop the server afterwards (Ctrl+C in its terminal).

## 5. Screenshot review: what good looks like
In `$TMPDIR/juni-check/<walk_id>/`:
- `0_trailhead.png`: Juni on the trail line at the start, readable size, feet on the ground (not floating, not sunk).
- `1_walk.png`: on the trail mid-walk, the camera behind her.
- `2_stop.png`: the comic bubble over her head with the stop's title and first sentence; the story card's text still readable.
- `7_last_before_end.png`: no bubble. `8_end.png`: the last bubble, HUD showing the full distance.
- `5_landed.png`: she stands on the trailhead after the fall with "Teleported in!".
- `9_phone_end.png`, `10_phone_stop.png`: the bubble entirely on screen on a phone (Juni may be behind the card).

The check moves Juni without scrolling, so outside `8_end.png` the story card may not match her bubble; that is expected.
- `6_reduced.png`: reduced motion, a still Juni with her bubble.

## 6. teleportHikes, LAST
Only after `PASS` and a good screenshot review:
```bash
node scripts/juni-teleport.mjs add <hike-id>
node scripts/juni-teleport.mjs check
```
It edits only the `"teleportHikes": [...]` line of `app/public/juni/lines.json` and refuses a hike whose walk is not
patched. Then end to end: `npm run dev`, open `#/hike/<hike-id>` on a desktop window, click "Walk this trail in 3D":
the 2D Juni says her teleport line, a flash, the walk opens and the 3D Juni says "Landed!"; scroll to the end.

## 7. Per-walk exceptions (the preflight warnings, and what to check for each)
| preflight says | what it means | check in the screenshots / by hand | action |
|---|---|---|---|
| `short trail (< 1500 m)` | zoom 16, few metres per screen | `0_trailhead.png`: Juni not huge (verify fails above 90 px) | report only |
| `long trail (> 15 km)` | many screens of scroll | `0_trailhead.png`: not tiny (fails under 20 px) | report only |
| `unusual camera PITCH/ZOOM` | the walk has its own camera (e.g. Angels Landing 64/15.9, Highline 43/14.8) | size, and the tilt buttons in your own browser (no lag) | report only, never tune |
| `stops ... closer than 2x hold` | bubbles follow each other with little walking between | `2_stop.png`; scroll it yourself, it should not feel stuck | report only |
| `holds are N% of the scroll` (above 40%) | short trail with several stops (Anhinga 41%) | scroll start to end: does it feel mostly paused? | report; the hold is shared, never per walk |
| `last stop N m before the end: juni.js moves it to the end` | the summit card is drawn at the end of the track | `8_end.png`: the card still names the end point | report only |
| `11_celebration.png` | the summit jump, frozen at 0.3 s (2026-12-09.5) | Juni in the air, arms up, confetti, a burst bubble with a SUMMIT word | report only |
| `last stop ... treated as a normal stop` | the trail runs on after the last stop | `7_last...`/`8_end` are not taken; verify warns | report only |
| `loop` | start and end are the same place | `5_landed.png` lands on the trailhead; the end bubble only at the very end | report only |
| `season data ...` | a season map or card text is missing | nothing for Juni; tell the lead (walk build issue) | report only |
| `zero stops` / `one stop only` | no or one bubble | verify warns | report only |

## 8. Record
Tick the walk's row in `STATUS.md` (patched, verified with the date, teleport). If the walk is one of the 23, also tick
its row in `docs/juni/ROLLOUT.md`'s checklist.
