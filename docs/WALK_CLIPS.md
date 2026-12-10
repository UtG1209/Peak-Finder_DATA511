# Walk clips: the looping hero clip for each 3D walk

This runbook is written so that someone (or an agent) who has never seen this repo can make the clip for one hike by reading only this file.

## 1. What a clip is for

Peak Finder is a static web app about 21 US national-park hikes. All 21 have a finished **3D trail walk**: a MapLibre page in `walks/<folder>/index.html` that flies a camera along the real trail over real terrain. On the hike page, the hero photo frame plays a short silent loop **recorded from that walk**. The loop is the doorway to the walk: clicking it opens the walk.

The clip is a recording of the walk, **not the walk itself**. A CI rule says nothing from `walks/` may load on the first screen, so the clip is its own small file under `app/public/clips/`, and the page loads it lazily after first paint.

Hikes without a walk get no clip. Every one of the 21 hikes has a walk now, so each can have a clip. Never fake one.

### The spec

| Item | Value |
|---|---|
| Length | 8 s by default, 6 to 10 s allowed (`--seconds`) |
| Frame | 800 x 820 px (about the hero photo's 878:900 shape), 24 fps; never upscaled |
| Audio | none (the files have no audio track) |
| Loop | seamless: the last second is cross-faded into the start |
| Files | `<hike-id>.webm` (VP9), `<hike-id>.mp4` (H.264, faststart), `<hike-id>.jpg` (poster, at most 900 px wide) |
| Size | each video file **at most 1.5 MB**; the script fails loudly if it can't get there |
| Where | `app/public/clips/` (default `--out`). The script also refreshes `app/public/clips/clips.json` (`{"<hike-id>": {"webm": bytes, "mp4": bytes}}`); `--index-only` rebuilds it without filming |
| Poster | the hike's hero photo (`app/public/photos/<hike-id>.jpg`) scaled to at most 900 px wide, or the first clip frame if there is no photo |

## 2. Prerequisites (check each one)

Run these from the repo root.

```bash
python3 --version          # 3.10 or newer; the script uses only the standard library
node --version             # 22 or newer
ffmpeg -version | head -1  # must exist, built with libvpx (VP9) and libx264
ffmpeg -hide_banner -encoders | grep -E 'libvpx-vp9|libx264'   # both lines must appear
ls app/node_modules/@playwright/test/index.mjs                # Node Playwright, used to drive Chromium
```

- **Playwright missing:** run `npm install` inside `app/`.
- **Chromium missing for Playwright:** run `cd app && npx playwright install chromium`.
- **ffmpeg missing:** on macOS, `brew install ffmpeg`.
- **No Homebrew / no sudo?** An ffmpeg from npm works: `npm i ffmpeg-static ffprobe-static` in a scratch folder, symlink both binaries into a folder, and put that folder first on `PATH` for the clip commands. Check that `ffmpeg -encoders` lists `libvpx-vp9` and `libx264`.
- **Ports:** the script picks a free local port by itself. **Never use port 4173**: it belongs to another project on this machine. The script refuses `--port 4173`, and never kill whatever is running there.
- **No network needed,** except that the walk page loads MapLibre from cdn.jsdelivr.net and fonts from Google. Terrain and imagery tiles are local files in `walks/<folder>/`.

## 3. The command

```bash
python3 pipeline/walks/make_clip.py <hike-id> [--out DIR] [--port N] [--seconds 8]
```

Example:

```bash
python3 pipeline/walks/make_clip.py navajo-loop-queens-garden
```

**Options worth knowing:**

| Option | What it does |
|---|---|
| `--out DIR` | Write somewhere other than `app/public/clips/`, e.g. for tests. |
| `--season summer` | `spring`, `summer` (default), `autumn` or `winter`: the walk's own season view. |
| `--from-m 2400` | Start the filmed stretch at 2,400 m along the walk route, instead of picking it automatically. |
| `--speed 45` | Metres of trail per second of clip. Use a lower value (20 to 30) for very short walks or slow, steep stair sections. |
| `--xfade 1` | Seconds cross-faded at the loop point. |
| `--tile-timeout 5000` | Milliseconds to wait for tiles per frame. |
| `--keep-frames` | Keep the PNG frames and print where, for inspection. |
| `--max-mb 1.5` | Size limit per video file. Do not raise it. |
| `--index-only` | Rebuild `clips.json` from the files in `--out`, then exit (no hike id needed). |

**Hike ids and walk folders:** `walks/manifest.json`, key `walks`, each entry's `hike_id`. Those are the only hikes that may get a clip.

## 4. How the script works (step by step)

1. It looks up `<hike-id>` in `walks/manifest.json` to find the walk folder. Nothing is hard-coded per hike.
2. It serves `walks/` with `python3 -m http.server` on a free port, bound to 127.0.0.1. The walk needs http: under `file://` the browser blocks its tile requests.
3. It runs **Node Playwright** (`app/node_modules/@playwright/test`), not Python Playwright, with headless Chromium and **SwiftShader** software WebGL (`--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`). Plain headless Chromium has no WebGL, so the map would be blank.
4. It waits until the walk's map is loaded, then hides everything except the map with CSS: story cards, HUD chips, the elevation strip, the season buttons, the back button, the credits, the cloud intro and the MapLibre controls.
5. It reads the walk's own route profile from the page: `PROFILE`, rows of `[lon, lat, dist_m, elev_m]`.
6. **It picks the stretch** to film. The length is `speed x (seconds + xfade)` metres, capped at the route length. It slides a window along the route in 10 m steps and keeps the one with the highest score: elevation change inside the window, plus 0.3 x how high the window climbs above the route's lowest point. That favours steep, high, open ground, such as the ridge, the switchbacks or the summit approach, over flat starts. `--from-m` overrides it.
7. **Camera path rules:**
   - The script uses the walk's **own** camera: its `pointAt(d)` for position, its `PITCH` and `ZOOM`, and its `headingAt(d)` for direction. Never invent camera settings; each walk's camera was tuned by hand.
   - The heading is smoothed with a 2-second centred average, done on unit vectors so north wrap-around is smooth. This removes the snapping you would get by driving the page's scroll under reduced motion.
   - The hiker marker is moved with the camera, so the orange or white dot walks the trail.
   - Distance advances at a constant rate: no easing, no jumps.
8. For every frame it moves the camera, then waits for MapLibre's `idle` event (all tiles loaded) or the tile timeout, then takes a screenshot. If more than 5% of frames hit the timeout, the script stops and tells you to raise `--tile-timeout`.
9. **Seamless loop:** it renders `seconds + xfade` of frames. Output frame `k` for `k < xfade x 24` is the extra frame `n + k` blended into frame `k`, so after the last frame the loop continues into a picture that is almost the next step of the path. There is no visible jump.
10. It encodes WebM (VP9, CRF 36, then 40, 44 …) and MP4 (H.264, CRF 26, then 29, 32 …), stepping CRF up until each file is at most 1.5 MB. If even the highest CRF is too big, it deletes the file and exits with an error.
11. It writes the poster, stops the server, deletes the temporary frames (unless `--keep-frames`) and prints a one-line JSON summary: stretch, sizes, poster source and minutes taken.

**Timing on the reference machine** (Apple Silicon laptop): about 2.4 minutes per clip. That is 216 frames at about 0.5 s each, plus encoding. SwiftShader uses about 6 CPU cores while it renders.

## 5. Eyeball the result (always do this)

Run the script with `--keep-frames`. It prints the frame folder, which has `raw/` (rendered frames) and `loop/` (the final frames). Then:

```bash
F=<the printed frame folder>
# contact sheet: one frame per second
ffmpeg -loglevel error -y -i $F/loop/%04d.png -vf "select='not(mod(n\,24))',scale=240:-1,tile=4x2" -frames:v 1 /tmp/sheet.png
# the loop point: the last two frames, then the first two, side by side; they must look like one continuous move
ffmpeg -loglevel error -y -i $F/loop/0190.png -i $F/loop/0191.png -i $F/loop/0000.png -i $F/loop/0001.png \
  -filter_complex "[0]scale=300:-1[a];[1]scale=300:-1[b];[2]scale=300:-1[c];[3]scale=300:-1[d];[a][b][c][d]hstack=4" /tmp/loop.png
ffprobe -v error -show_entries stream=codec_type,codec_name,width,height:format=duration -of compact <out-dir>/<id>.webm   # <out-dir> is --out, default app/public/clips
```

The loop strip uses frames 0190 and 0191 because an 8 s clip has 192 frames (0000 to 0191). For other lengths, use the last two frame numbers (`ls $F/loop | tail -2`).

When you are done inspecting, delete the kept frame folder (`rm -rf $F`; it is in the system temp folder and the script never removes it when `--keep-frames` is used).

Open both images. **What bad looks like:**

- **Blank or flat colour terrain**, or only a sky gradient: WebGL didn't start. Check the SwiftShader flags and that Chromium is installed.
- **Grey or blurry patches, or missing imagery squares:** tiles were not loaded. Raise `--tile-timeout` (8000) and run again.
- **UI chrome left in** (cards, chips, the elevation strip, buttons, credits, clouds): the walk uses an element the hide-CSS misses. Add its selector to the `addStyleTag` block in `NODE_JS` in the script.
- **A visible jump at the loop point:** check `--xfade` (at least 0.75).
- **The camera whips round, or the stretch is boring** (flat, or looking at nothing): pick another stretch with `--from-m`, using the elevation profile in `walks/<folder>/profile.json` (`points: [[dist_m, elev_m], …]`).
- **A file over 1.5 MB:** the script already fails. Shorten `--seconds` or lower `--speed`, since less change per frame compresses better.
- **The ffprobe line shows an `audio` stream:** that is wrong, but it should never happen (`-an`).

## 6. Known problems and fixes

- **Headless Chromium has no WebGL:** use SwiftShader (see the flags in step 3). A headed browser is not needed.
- **`file://` does not work:** the walk fetches its tiles, so serve `walks/` over http. The script does this.
- **Tiles not loaded when the frame is taken:** wait for `map.once('idle')` after `jumpTo`, with a timeout. Never use a fixed sleep.
- **SwiftShader is slow and CPU heavy,** about 0.5 s per frame: run at most 4 clips at once (section 9).
- **The camera snapped when driven through the page's scroll under reduced motion:** the first Angels Landing clip, in the v6 mockup, was made that way. The script now sets the camera directly and smooths the heading.
- **The first clip ended with a jump back to its start:** fixed by the cross-faded loop (step 9).
- **`map` is a top-level `const` in the walk page, not `window.map`:** reach it by name inside `page.evaluate`. `window.map` is the map's `<div>`.
- **Newer walks have a cloud intro** (`#cloudIntro`) and a back transition (`#backTransition`): the script hides both.

## 7. Per walk type

All 21 walks use the same page template (`PROFILE`, `pointAt`, `headingAt`, `PITCH`, `ZOOM`), so the same command works for every walk type.

Which walk is which shape: `pipeline/walks/specs/<folder>.json` (`route_via` = loop, `osm_steps` = stairs); route length = last row of `walks/<folder>/profile.json`.

- **Out-and-back** (most walks, e.g. Angels Landing, Half Dome, Longs Peak): the walk route runs one way, trailhead to turnaround. Auto-pick usually lands on the final climb. Angels Landing in the v6 mockup used the chains to the summit: about `--from-m 2920 --season autumn`.
- **Loop trails** (`route_via`: Navajo Loop/Queens Garden, Skyline Trail): any stretch loops seamlessly thanks to the cross-fade; auto-pick takes the climb with the most relief. Tested: Navajo Loop, auto-picked 2,790 to 3,195 m (the climb out of the amphitheatre), no fixes needed.
- **Stair trails** (`osm_steps`: Moro Rock, and Navajo's switchbacks): short and steep. Use `--speed 20` to 30 so the steps don't blur past.
- **How to judge a short-walk clip:** extract the contact sheet; if the hiker marker barely moves on screen across the 8 s (slow terrain drift, as happened for Mesa Arch at the default speed), rerun once with `--speed 20` and keep whichever clip has clearer movement along the trail.
- **Short walks** (route under about 1 km: Moro Rock 397 m, Mesa Arch 545 m, General Sherman Tree 747 m, Clingmans Dome 1,016 m): at the default speed the stretch (405 m) is most or all of the walk, capped at the route length. For the shortest, lower `--speed` to about 20 so the clip is not a dash.
- **Long walks** (over 8 km: Alum Cave, Skyline, Grinnell, North Cascades, Highline, Longs Peak, Half Dome, Bright Angel): auto-pick works; check that the stretch isn't a flat traverse, and look at the profile if it is.

## 8. Prompt template for a subagent

Copy, fill in `<hike-id>`, and send:

```
Make the 3D-walk hero clip for hike <hike-id> in the repo at <REPO_ROOT> (the folder that contains walks/ and pipeline/).
Follow docs/WALK_CLIPS.md exactly (read all of it first). Run:
  python3 pipeline/walks/make_clip.py <hike-id> --keep-frames
Then eyeball it as in section 5 (contact sheet + loop strip; look at both images) and fix problems with
the options in sections 4 to 7 (stretch, speed, tile timeout), rerunning as needed.
Rules: do not edit anything in walks/, do not commit or push, do not touch .env, never use or kill port 4173,
only write files under app/public/clips/ (and temporary files in the system temp folder).
Report: the three output paths, both video sizes in KB, the stretch filmed (metres, from the summary line),
the season, the minutes taken, and in two sentences what you saw in the contact sheet and at the loop point.
If something failed, report the exact error and what you tried.
```

## 9. Batching all walks (for the parent agent)

1. List the hikes: `python3 -c "import json;print('\n'.join(w['hike_id'] for w in json.load(open('walks/manifest.json'))['walks'].values()))"`. That gives one id per walk (21 today); skip any that already have a reviewed clip.
2. Run **at most 4 at a time, and 2 is the practical number on a laptop**: SwiftShader uses about 6 cores per clip. Each subagent (or each shell lane) gets one hike id. Ports are picked automatically, so parallel runs don't collide.
3. Measured on an Apple Silicon laptop (2026-12-02): about 3.5 minutes per clip alone, 7 to 8 minutes each with 2 running together; all 21 took about 1.5 hours in two lanes.
   If you drive the batch from a shell, use one script per lane with the hike ids as arguments, **not `xargs -L 1` on a file whose lines end in a space** (it joins the next line onto the argument list and the runs fail with "unrecognized arguments").
   Never stop a stuck batch with `pkill -f http.server`: it matches other projects' servers too. Stop only the process ids you started.
4. Results are named by hike id: `app/public/clips/<hike-id>.webm`, `.mp4` and `.jpg`. Nothing else goes in that folder.
5. **After each batch:**
   - Check every report has three paths and both sizes at or under 1500 KB.
   - Open two or three contact sheets yourself.
   - Rerun any hike whose report mentions missing tiles, UI chrome or a boring stretch, with `--from-m` or `--speed` as needed.
6. **At the end:**
   - Run `ls -la app/public/clips/`: there should be 63 files (21 x 3) plus `clips.json`, and no others. `npm run check` runs `scripts/clips-check.mjs`, which fails on a missing or extra clip, a video over 1.5 MB, or a `clips.json` that does not match.
   - Run `du -ch app/public/clips/*.webm app/public/clips/*.mp4 | tail -1` for the total.
   - Remember the app must lazy-load these, never on the first paint.

## 9b. What we learned making the first 21 (2026-12-02)
- Auto-pick was good for most hikes. Three needed a second stretch with `--from-m`: **Bright Angel** (the auto-pick sat on the rim village: `--from-m 4400` films the switchbacks), **Skyline** (`--from-m 1600`, the sustained climb) and **Mesa Arch** (flat, 545 m; `--speed 25 --from-m 0 --season autumn`).
- Some clips stay modest because the source imagery is coarse or washed out, not because of the script: Mesa Arch (blocky tiles), General Sherman Tree (dark canopy), Cascade Pass (snow-bright terrain). Do not chase them with more reruns.
- Write reruns to a scratch `--out` folder and copy them over only if the contact sheet is better.
- Short walks (under about 1 km) need `--speed 25` to 30.

## 10. Rules

- **Do not edit anything in `walks/`**: walk pages, tiles, photos or the manifest. The clip only reads them.
- **Do not commit or push.**
- **Do not touch `.env`.** The clips need no API keys.
- **Never use or kill port 4173.**
- **Never make a clip for a hike that has no walk** in `walks/manifest.json`.
