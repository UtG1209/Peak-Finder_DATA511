#!/usr/bin/env python3
"""Make the short, silent, looping hero clip for one hike's 3D walk (runbook: docs/WALK_CLIPS.md).

    python3 pipeline/walks/make_clip.py <hike-id> [--out DIR] [--port N] [--seconds 8]

What it does:
  1. Finds the walk folder for <hike-id> in walks/manifest.json.
  2. Serves walks/ over http on a free local port (never 4173).
  3. Opens the real walk page headless in Chromium (Node Playwright from app/node_modules) with
     SwiftShader WebGL, hides everything except the map, and reads the walk's route profile.
  4. Picks the route's most striking stretch (largest elevation change, biased toward high ground),
     unless --from-m is given.
  5. Moves the walk's own camera (its pointAt, PITCH, ZOOM; heading from headingAt, smoothed) along
     that stretch, one frame at a time, and screenshots each frame only after the tiles have loaded.
  6. Makes the loop seamless: renders `--xfade` extra seconds and cross-fades them into the start.
  7. Encodes WebM (VP9) and MP4 (H.264), no audio, and raises CRF until each file is <= --max-mb.
  8. Writes a poster still: the hike's hero photo (app/public/photos/<id>.jpg) scaled to <= 900 px wide,
     or the first clip frame when there is no photo.
  9. Stops the server and deletes the temporary frames (unless --keep-frames).

Outputs: <out>/<hike-id>.webm, <out>/<hike-id>.mp4, <out>/<hike-id>.jpg (default out: app/public/clips),
and it refreshes <out>/clips.json. `make_clip.py --index-only` rebuilds clips.json without filming anything.
It never edits walks/.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WALKS = ROOT / "walks"
PLAYWRIGHT = ROOT / "app" / "node_modules" / "@playwright" / "test" / "index.mjs"
FORBIDDEN_PORTS = {4173}  # belongs to another project on this machine
W, H = 800, 820  # about the hero photo's 878:900 shape; never shown larger, so never upscaled
FPS = 24


def die(msg: str) -> None:
    print(f"make_clip: ERROR: {msg}", file=sys.stderr)
    sys.exit(1)


def walk_dir_for(hike_id: str) -> Path:
    manifest = json.loads((WALKS / "manifest.json").read_text())
    for folder, entry in manifest["walks"].items():
        if entry.get("hike_id") == hike_id:
            d = WALKS / folder
            if not (d / "index.html").exists():
                die(f"manifest lists {folder} for {hike_id} but {d}/index.html is missing")
            return d
    die(f"no walk for {hike_id} in walks/manifest.json (hikes without a walk get no clip, on purpose)")


def free_port(wanted: int | None) -> int:
    if wanted is not None:
        if wanted in FORBIDDEN_PORTS:
            die(f"port {wanted} is reserved for another project; pick another")
        with socket.socket() as s:
            try:
                s.bind(("127.0.0.1", wanted))
            except OSError:
                die(f"port {wanted} is busy; pick another or leave --port out")
        return wanted
    while True:
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            port = s.getsockname()[1]
        if port not in FORBIDDEN_PORTS:
            return port


def wait_for_server(port: int, timeout: float = 10) -> None:
    t0 = time.time()
    while time.time() - t0 < timeout:
        with socket.socket() as s:
            if s.connect_ex(("127.0.0.1", port)) == 0:
                return
        time.sleep(0.1)
    die(f"local server did not start on port {port}")


def pick_stretch(profile: list[list[float]], span: float, from_m: float | None) -> float:
    """Start distance (m) of the stretch to film. profile: [[dist_m, elev_m], ...] along the walk route."""
    total = profile[-1][0]
    if span >= total:
        return 0.0
    if from_m is not None:
        return max(0.0, min(from_m, total - span))
    emin = min(e for _, e in profile)
    best, best_a = -1.0, 0.0
    a = 0.0
    while a + span <= total:
        es = [e for d, e in profile if a <= d <= a + span]
        if es:
            # big elevation change in view, plus a bias toward the high, open part of the route
            score = (max(es) - min(es)) + 0.3 * (max(es) - emin)
            if score > best:
                best, best_a = score, a
        a += 10.0
    return best_a


def smooth_headings(raw: list[float], window: int) -> list[float]:
    """Centred moving average of compass bearings (degrees), done on unit vectors so 359 -> 1 is smooth."""
    out = []
    n = len(raw)
    for i in range(n):
        lo, hi = max(0, i - window // 2), min(n, i + window // 2 + 1)
        sx = sum(math.sin(math.radians(b)) for b in raw[lo:hi])
        sy = sum(math.cos(math.radians(b)) for b in raw[lo:hi])
        out.append((math.degrees(math.atan2(sx, sy)) + 360) % 360)
    return out


# The browser side. Reads params from argv[2] (JSON), prints one JSON line per stage.
NODE_JS = r"""
import { chromium } from '%PLAYWRIGHT%'
const P = JSON.parse(process.argv[2])
const out = (o) => console.log(JSON.stringify(o))
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await b.newPage({ viewport: { width: P.w, height: P.h } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.goto(P.url, { waitUntil: 'load' })
// map is a top-level const in every walk page; the walk sets it up on load
await page.waitForFunction(() => typeof map !== 'undefined' && map.loaded() && map.getSource('hiker'), null, { timeout: 90000 })
// hide everything but the 3D map: cards, HUD, profile strip, buttons, credits, cloud intro, MapLibre controls
await page.addStyleTag({ content: `
  body > *:not(#stage) { display: none !important; }
  #stage > *:not(#map) { display: none !important; }
  .maplibregl-control-container, #cloudIntro, #backTransition { display: none !important; }
  html, body { overflow: hidden !important; }` })
await page.evaluate(() => scrollTo(0, 0))
await page.waitForTimeout(1500)
if (P.stage === 'profile') {
  const prof = await page.evaluate(() => PROFILE.map((r) => [r[2], r[3]]))
  out({ profile: prof, pitch: await page.evaluate(() => PITCH), zoom: await page.evaluate(() => ZOOM), errors })
  await b.close(); process.exit(0)
}
// stage 'headings': raw headingAt for every frame distance
if (P.stage === 'headings') {
  out({ headings: await page.evaluate((ds) => ds.map((d) => headingAt(d)), P.dists), errors })
  await b.close(); process.exit(0)
}
// stage 'frames': move the camera and screenshot after tiles load
let slow = 0
const t0 = Date.now()
for (let i = 0; i < P.dists.length; i++) {
  const ok = await page.evaluate(([d, bear, timeout]) => new Promise((resolve) => {
    // keep the page's own scroll-driven state in step, so a stray tick() lands on the same spot
    try { target = current = d } catch (e) {}
    const p = pointAt(d)
    map.jumpTo({ center: p, bearing: bear, pitch: PITCH, zoom: ZOOM })
    map.getSource('hiker').setData({ type: 'Feature', geometry: { type: 'Point', coordinates: p } })
    let done = false
    const finish = (v) => { if (!done) { done = true; resolve(v) } }
    map.once('idle', () => finish(true))
    map.triggerRepaint()
    setTimeout(() => finish(map.areTilesLoaded()), timeout)
  }), [P.dists[i], P.bears[i], P.tileTimeout])
  if (!ok) slow++
  await page.screenshot({ path: `${P.dir}/${String(i).padStart(4, '0')}.png` })
  if (i % 24 === 0) out({ progress: i, of: P.dists.length, secs: Math.round((Date.now() - t0) / 1000) })
}
out({ done: P.dists.length, tilesNotLoaded: slow, secs: Math.round((Date.now() - t0) / 1000), errors })
await b.close()
"""


def run_node(params: dict) -> list[dict]:
    script = Path(params["tmp"]) / "clip.mjs"
    script.write_text(NODE_JS.replace("%PLAYWRIGHT%", PLAYWRIGHT.as_posix()))
    proc = subprocess.Popen(["node", str(script), json.dumps(params)], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    lines = []
    for line in proc.stdout:
        line = line.strip()
        if not line.startswith("{"):
            continue
        msg = json.loads(line)
        lines.append(msg)
        if "progress" in msg:
            print(f"  frame {msg['progress']}/{msg['of']} ({msg['secs']} s)", flush=True)
    err = proc.stderr.read()
    if proc.wait() != 0:
        die(f"browser step '{params['stage']}' failed:\n{err[-2000:]}")
    return lines


def ffmpeg(*args: str) -> None:
    r = subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *args], capture_output=True, text=True)
    if r.returncode != 0:
        die(f"ffmpeg failed: {' '.join(args[:6])} ...\n{r.stderr[-1500:]}")


def loop_plan(n_out: int, n_fade: int) -> list[tuple]:
    """How each output frame k is made from the n_out + n_fade rendered frames.
    ("copy", k) for k >= n_fade; ("blend", n_out + k, k, w) for k < n_fade: rendered frame n_out + k
    fading into rendered frame k, w = weight of the true start frame k.
    The last output frame (src[n_out-1]) is followed on loop by a frame that is mostly src[n_out]: seamless."""
    return [("copy", k) if k >= n_fade else ("blend", n_out + k, k, (k + 0.5) / n_fade) for k in range(n_out)]


def output_paths(out_dir: Path, hike_id: str) -> dict[str, Path]:
    return {kind: out_dir / f"{hike_id}.{kind}" for kind in ("webm", "mp4", "jpg")}


def build_index(clips_dir: Path) -> dict[str, dict[str, int]]:
    """{hike_id: {"webm": bytes, "mp4": bytes}} for every hike that has both videos in clips_dir."""
    index: dict[str, dict[str, int]] = {}
    for f in sorted(clips_dir.iterdir()):
        if f.suffix in (".webm", ".mp4"):
            index.setdefault(f.stem, {})[f.suffix[1:]] = f.stat().st_size
    return {h: {"webm": v["webm"], "mp4": v["mp4"]} for h, v in index.items() if "webm" in v and "mp4" in v}


def write_index(clips_dir: Path) -> None:
    """Write clips.json (the list the Hike page reads, and scripts/clips-check.mjs verifies)."""
    (clips_dir / "clips.json").write_text(json.dumps(build_index(clips_dir), indent=2) + "\n")


def crossfade_loop(src: Path, dst: Path, n_out: int, n_fade: int) -> None:
    dst.mkdir(parents=True, exist_ok=True)
    for k, step in enumerate(loop_plan(n_out, n_fade)):
        out = dst / f"{k:04d}.png"
        if step[0] == "copy":
            shutil.copyfile(src / f"{k:04d}.png", out)
            continue
        _, a, b, w = step
        ffmpeg("-i", str(src / f"{a:04d}.png"), "-i", str(src / f"{b:04d}.png"),
               "-filter_complex", f"[0][1]blend=all_expr='A*{1 - w:.4f}+B*{w:.4f}'", "-frames:v", "1", str(out))


def encode(frames: Path, out: Path, kind: str, max_bytes: int) -> int:
    crfs = [36, 40, 44, 48, 52] if kind == "webm" else [26, 29, 32, 35, 38]
    for crf in crfs:
        if kind == "webm":
            ffmpeg("-framerate", str(FPS), "-i", str(frames / "%04d.png"), "-c:v", "libvpx-vp9", "-b:v", "0",
                   "-crf", str(crf), "-row-mt", "1", "-pix_fmt", "yuv420p", "-an", str(out))
        else:
            ffmpeg("-framerate", str(FPS), "-i", str(frames / "%04d.png"), "-c:v", "libx264", "-preset", "slow",
                   "-crf", str(crf), "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", str(out))
        size = out.stat().st_size
        print(f"  {out.name}: crf {crf} -> {size / 1e6:.2f} MB")
        if size <= max_bytes:
            return size
    out.unlink(missing_ok=True)
    die(f"{out.name} is still over {max_bytes / 1e6:.1f} MB at crf {crfs[-1]}; use fewer --seconds or a smaller --speed")


def hero_photo(hike_id: str) -> Path | None:
    try:
        hikes = json.loads((ROOT / "app" / "public" / "data" / "hikes.json").read_text())
    except (OSError, ValueError):
        return None
    for h in hikes:
        if h.get("id") == hike_id and h.get("photo", {}).get("file"):
            p = ROOT / "app" / "public" / h["photo"]["file"]
            return p if p.exists() else None
    return None


def main() -> None:
    ap = argparse.ArgumentParser(description="Make the looping hero clip of one hike's 3D walk.")
    ap.add_argument("hike_id", nargs="?", help="hike id from walks/manifest.json (not needed with --index-only)")
    ap.add_argument("--index-only", action="store_true", help="only rebuild clips.json from the files in --out, then exit")
    ap.add_argument("--out", default=str(ROOT / "app" / "public" / "clips"), help="output folder (default app/public/clips)")
    ap.add_argument("--port", type=int, default=None, help="local port for the walk server (default: any free port, never 4173)")
    ap.add_argument("--seconds", type=float, default=8.0, help="clip length, 6 to 10 (default 8)")
    ap.add_argument("--xfade", type=float, default=1.0, help="seconds cross-faded at the loop point (default 1)")
    ap.add_argument("--speed", type=float, default=45.0, help="metres of trail per second of clip (default 45)")
    ap.add_argument("--from-m", type=float, default=None, help="start the stretch at this distance along the walk route (m); default: auto")
    ap.add_argument("--season", default="summer", choices=["spring", "summer", "autumn", "winter"])
    ap.add_argument("--max-mb", type=float, default=1.5, help="hard size limit per video file (default 1.5)")
    ap.add_argument("--tile-timeout", type=int, default=5000, help="ms to wait for tiles per frame (default 5000)")
    ap.add_argument("--keep-frames", action="store_true", help="keep the PNG frames (path printed) for inspection")
    a = ap.parse_args()

    if a.index_only:
        out = Path(a.out).resolve()
        write_index(out)
        print(f"make_clip: wrote {out / 'clips.json'} ({len(build_index(out))} clips)")
        return
    if not a.hike_id:
        die("give a hike id, or --index-only")
    if not 6 <= a.seconds <= 10:
        die("--seconds must be between 6 and 10")
    for tool in ("node", "ffmpeg"):
        if not shutil.which(tool):
            die(f"{tool} is not installed (see docs/WALK_CLIPS.md, prerequisites)")
    if not PLAYWRIGHT.exists():
        die(f"Playwright not found at {PLAYWRIGHT}; run `npm install` in app/ (docs/WALK_CLIPS.md)")

    walk = walk_dir_for(a.hike_id)
    out_dir = Path(a.out).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    port = free_port(a.port)
    tmp = Path(tempfile.mkdtemp(prefix=f"clip-{a.hike_id}-"))
    started = time.time()
    print(f"make_clip: {a.hike_id} -> walk {walk.name}, port {port}, out {out_dir}")

    server = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1", "--directory", str(WALKS)],
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        wait_for_server(port)
        base = {"url": f"http://127.0.0.1:{port}/{walk.name}/index.html?season={a.season}", "w": W, "h": H,
                "tmp": str(tmp), "tileTimeout": a.tile_timeout}

        info = run_node({**base, "stage": "profile"})[-1]
        profile = info["profile"]
        total = profile[-1][0]
        n_out, n_fade = round(a.seconds * FPS), round(a.xfade * FPS)
        n_all = n_out + n_fade
        span = min(a.speed * (a.seconds + a.xfade), total)
        start = pick_stretch(profile, span, a.from_m)
        dists = [start + span * i / (n_all - 1) for i in range(n_all)]
        print(f"  route {total:.0f} m; filming {start:.0f} to {start + span:.0f} m "
              f"({start / total:.0%} to {(start + span) / total:.0%} of the walk), {n_all} frames")

        raw = run_node({**base, "stage": "headings", "dists": dists})[-1]["headings"]
        bears = smooth_headings(raw, window=2 * FPS)

        frames = tmp / "raw"
        frames.mkdir()
        done = run_node({**base, "stage": "frames", "dists": dists, "bears": bears, "dir": str(frames)})[-1]
        if done.get("errors"):
            print(f"  page errors: {done['errors'][:3]}")
        if done["tilesNotLoaded"] > 0.05 * n_all:
            die(f"{done['tilesNotLoaded']} of {n_all} frames were taken before tiles loaded; "
                "raise --tile-timeout (see docs/WALK_CLIPS.md, known problems)")
        print(f"  frames rendered in {done['secs']} s ({done['tilesNotLoaded']} without full tiles)")

        looped = tmp / "loop"
        crossfade_loop(frames, looped, n_out, n_fade)

        max_bytes = int(a.max_mb * 1_000_000)
        paths = output_paths(out_dir, a.hike_id)
        sizes = {kind: encode(looped, paths[kind], kind, max_bytes) for kind in ("webm", "mp4")}

        poster = paths["jpg"]
        photo = hero_photo(a.hike_id)
        src = photo if photo else looped / "0000.png"
        ffmpeg("-i", str(src), "-vf", "scale='min(900,iw)':-2", "-q:v", "3", "-frames:v", "1", str(poster))

        summary = {
            "hike_id": a.hike_id, "walk": walk.name, "season": a.season, "seconds": a.seconds,
            "stretch_m": [round(start), round(start + span)], "route_m": round(total),
            "webm_bytes": sizes["webm"], "mp4_bytes": sizes["mp4"], "poster": poster.name,
            "poster_from": "hero photo" if photo else "first clip frame",
            "minutes": round((time.time() - started) / 60, 1),
        }
        write_index(out_dir)
        print("make_clip: done " + json.dumps(summary))
        if a.keep_frames:
            print(f"  frames kept in {tmp}")
    finally:
        server.terminate()
        server.wait(timeout=5)
        if not a.keep_frames:
            shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
