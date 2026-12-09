---
name: juni-walk
description: Put Juni, the Peak Finder 3D explorer (scroll-walking character, checkpoint comic bubbles, scroll hold, third-person camera, sky-fall arrival), on one walk page in walks/ and verify it on desktop and phone, then (lead only) add the hike to teleportHikes. Use for "add Juni to <walk>", "roll Juni out", "Juni for the new hike", or when leading subagents that do it five walks at a time.
---

# juni-walk

Follow the steps in order, literally. Each step says the command, what you should see, and when to STOP. Background:
`juni-kit/README.md`; failures: `juni-kit/PITFALLS.md`; many walks: `juni-kit/BATCH.md`; a brand-new hike: `juni-kit/NEW_HIKE.md`.

## Rules (break none)
- Edit only `walks/<walk_id>/index.html`, and only through `patch_walk_juni.py`. Never by hand, never with `sed -i`.
- Never edit `walks/_shared/juni/`, `app/`, `pipeline/trail_kit/template/template.html`, the scripts, or another walk.
  If a walk needs a code change: STOP and report it.
- `app/public/juni/lines.json` is changed only by `node scripts/juni-teleport.mjs add <hike-id>`, only by the lead,
  only after this walk printed `PASS`. Never rewrite the file whole.
- Never re-run the trail kit's tile steps (s2/s3). Never hand-edit `app/public/data/*.json`.
- Start and stop only the server you started. Never stop anything on 4173, 5199, 5301, 5321, 4393.
- One browser check at a time per agent; at most 5 agents run checks at once.
- No commit, no push, no AI or co-author lines, unless the user asks.

## Your three values (fill these in first, then copy every command with them substituted)
- `<REPO>`: the absolute path of the repo checkout (the folder holding `walks/` and `scripts/`). Agents: your shell
  forgets `cd` and variables between calls, so **every command below starts with `cd "<REPO>" &&`**.
- `<walk_id>` and `<hike-id>`: from the table in `juni-kit/STATUS.md`, or print them all:
  `cd "<REPO>" && python3 -c "import json;[print(w, v['hike_id']) for w, v in json.load(open('walks/manifest.json'))['walks'].items()]"`
  (walk ids use `_`, hike ids use `-`; `grand_canyon` is `bright-angel-trail`).
- `<port>`: the one the lead gave you (5311 to 5320). Working alone: 5311.

Scratch folder for everything you make: `$TMPDIR/juni-check/<walk_id>` (screenshots, server log, pid).

## Step 0. Tools present (once per machine)
```bash
cd "<REPO>" && node --version && python3 --version && ls walks/_shared/juni/ && ls app/node_modules/playwright/package.json
```
Expect: Node v22 or newer, Python 3.x, `LICENSE juni.js three.min.js`, and the playwright path.
- No `app/node_modules/playwright`: run `cd "<REPO>" && npm --prefix app install` (a full checkout). If that is not
  possible (no `app/package.json`, e.g. a partial tree), install Playwright on its own once and use it through
  `PLAYWRIGHT_DIR`:
  ```bash
  npm install --prefix "$TMPDIR/juni-pw" playwright@1.65.1 && "$TMPDIR/juni-pw/node_modules/.bin/playwright" install chromium
  ```
  then write Step 5's command as `cd "<REPO>" && PLAYWRIGHT_DIR="$TMPDIR/juni-pw/node_modules/playwright" node scripts/verify-juni-walk.mjs ...`
  (any existing `.../node_modules/playwright` folder works, e.g. another checkout's `app/node_modules/playwright`).
- `walks/_shared/juni/` missing: STOP, the checkout lacks the kit files (`juni-kit/INSTALL.md` in the zip).

## Step 1. Preflight (static, no browser)
```bash
cd "<REPO>" && node scripts/juni-rollout-preflight.mjs <walk_id>; echo "exit $?"
```
Expect a header line, one row for the walk (km, stops, minGap, toEnd, loop, hold%, track, pitch/zoom, state), a
`WARNINGS` list, `1 walks, 0 blocked, ...` and `exit 0`.
- `exit 1` or a `BLOCKED` row: STOP, report the row.
- Warnings never block. Copy each one into your report; `juni-kit/RUNBOOK.md` ("Per-walk exceptions") says what to
  look at in the screenshots for each kind.

## Step 2. Dry run
```bash
cd "<REPO>" && python3 pipeline/walks/patch_walk_juni.py <walk_id> --dry-run; echo "exit $?"
```
Expect `[would]   <walk_id>: card placement, scroll hold, camera heading, camera pitch, load block` (not patched yet)
or `[ok]      <walk_id>` (already patched and current; go on, Step 3 changes nothing).
- `[DIFFERS]`: STOP. The page's lines differ from the kit's; do not edit it by hand. Report the line.
- `[MISSING]`: wrong walk id (use the `_` walk id, not the hike id).

## Step 3. Patch and check
```bash
cd "<REPO>" && python3 pipeline/walks/patch_walk_juni.py <walk_id> && python3 pipeline/walks/patch_walk_juni.py <walk_id> --check; echo "exit $?"
```
Expect `[patched] <walk_id>` (or `[ok]` if it already was), then `shared script version: <YYYY-MM-DD.N>`,
`[ok]      <walk_id>`, `exit 0`.
- `[STALE]` after patching: STOP and report (the shared script changed under you).
- `version: NOT FOUND`: STOP, `walks/_shared/juni/juni.js` is missing or broken.

## Step 4. Serve the walks folder on your port
```bash
cd "<REPO>" && mkdir -p "$TMPDIR/juni-check/<walk_id>" && (nohup python3 -m http.server <port> --bind 127.0.0.1 --directory walks > "$TMPDIR/juni-check/<walk_id>/server.log" 2>&1 & echo $! > "$TMPDIR/juni-check/<walk_id>/server.pid") && sleep 1 && curl -sI http://127.0.0.1:<port>/<walk_id>/index.html | head -1
```
Expect `HTTP/1.0 200 OK`.
- Empty output or `Address already in use` in `server.log`: the port is taken. Do NOT stop what holds it. Try the
  next free port in your range (`lsof -iTCP:<port> -sTCP:LISTEN` shows if it is used) or ask the lead.
- Use `127.0.0.1`, not `localhost` (Node may try IPv6 first and miss a server bound to IPv4).

## Step 5. Verify in a browser (desktop 1400x800 and phone 390x844), about 2 to 5 minutes
```bash
cd "<REPO>" && node scripts/verify-juni-walk.mjs <walk_id> --base http://127.0.0.1:<port> --out "$TMPDIR/juni-check"; echo "exit $?"
```
Agents: give the Bash call a 600000 ms timeout (Anhinga, the shortest walk, took 2 min 40 s; long walks take longer). It prints one `ok`/`warn`/`FAIL` line per check, then ONE summary:
`PASS <walk_id>: <n> checks, desktop + phone, <k> warnings (...) | shots <TMPDIR>/juni-check/<walk_id>` and `exit 0`.
- `FAIL <walk_id>: ...`: find the failing check in `juni-kit/PITFALLS.md` (search for its words). Do not change
  any code or setting to make it pass; report the line and the matching pitfall.
- `Playwright not found`: Step 0. `Executable doesn't exist` (no Chromium): `cd "<REPO>/app" && npx playwright install chromium`, then repeat.
- `crashed: ... Timeout ... waiting for function`: the page did not load MapLibre (it needs the internet:
  cdn.jsdelivr.net) or the server stopped (check Step 4's curl again). Repeat once; a second crash: report it.
- `warn` lines do not fail the walk; copy them into the report.

## Step 6. Stop your server
```bash
kill "$(cat "$TMPDIR/juni-check/<walk_id>/server.pid")" && echo stopped
```
Expect `stopped`. Kill only this pid.

## Step 7. Look at the screenshots (open each png in `$TMPDIR/juni-check/<walk_id>/`; agents: use the Read tool on each file's full path)
verify moves Juni straight to a distance without scrolling, so in every shot except `8_end.png` the story card on the
left is the one for the scroll position, NOT her position: a card that does not match the bubble is expected there.
| file | good |
|---|---|
| `0_trailhead.png` | Juni small but clear (20 to 90 px tall) on the trail line at the start, feet on the ground |
| `1_walk.png` | she is on the trail, facing along it, camera behind her |
| `2_stop.png` | a comic bubble over her head with the stop's title; it does not cover the story card's text |
| `7_last_before_end.png` | NO bubble yet (just before the end) |
| `8_end.png` | the last stop's bubble; HUD at the full distance; bubble and card not badly overlapping |
| `5_landed.png` | after the sky-fall: standing on the trailhead with the "Teleported in!" bubble, not in the air or underground |
| `9_phone_end.png`, `10_phone_stop.png` | phone: bubble fully on screen and readable (Juni herself may be hidden behind the story card; the Look/Tilt/Behind her buttons overlapping the card title is a known open issue, PITFALLS #23: do not report it again) |
| `3_back.png`, `4_fall.png`, `6_reduced.png` | turned round; mid-fall; reduced motion: still pose with bubble |
Anything not "good": describe it in `issues:` (file name + what is wrong). Do not tune camera, size or hold per walk.

## Step 8. teleportHikes (LEAD ONLY, last, only after `PASS`)
Subagents skip this step. The lead, after reading the subagent's report:
```bash
cd "<REPO>" && node scripts/juni-teleport.mjs add <hike-id> && node scripts/juni-teleport.mjs check
```
Expect `added <hike-id>: teleportHikes now <n> ids` then `ok: every id has a patched walk`.
`refused: ... has no Juni block`: the walk is not patched in this checkout; go back to Step 3. In a partial tree (only
some walks copied), `check` also prints `PROBLEM` for listed ids whose walk folder is absent; only the full checkout must say `ok`.
Then tick the walk's row in `juni-kit/STATUS.md` (patched, verified date, teleport).

## Step 9. Report (exactly this shape, `juni-kit/REPORT_TEMPLATE.md`)
```
PASS|FAIL <walk_id>: ...            <- the summary line from Step 5, pasted
shots: <TMPDIR>/juni-check/<walk_id>
preflight: <the walk's preflight warnings, or none>
issues: <what the screenshots showed that is not "good", anything odd, or none>
```
Do not commit.
