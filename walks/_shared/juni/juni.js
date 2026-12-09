// Juni: an original low-poly explorer (our own design, no third-party character art) who walks the trail on the
// 3D terrain as a MapLibre custom layer. One shared script for every walk page; pipeline/walks/patch_walk_juni.py adds
// it, three.js (three.min.js here) and four one-line hooks to a page. It reads the page's globals: map, PROFILE, TOTAL,
// current, target, raf, tick, headingAt, elevAt, layoutSteps, onScroll. If any is missing or WebGL fails, Juni removes
// herself and the walk works as before.
// First person ("First person" button, key V, kept in sessionStorage): Juni is hidden and the camera sits at her eye on
// the terrain, looking along the trail. MapLibre 4 has no free camera, so juni.js wraps this map's jumpTo: the page's
// tick still passes centre and bearing, and first person swaps in the centre, pitch and zoom that put the camera at
// the eye (map.calculateCameraOptionsFromTo). No page hook changes. Any error there drops back to third person.
(function () {
  'use strict';
  const JUNI_VERSION = '2026-12-09.5';   // patch_walk_juni.py --check reports this; bump it whenever the hooks or hold rules change
  // ---- config ----------------------------------------------------------------------------------------------------
  const HEIGHT_M = 75;      // drawn ~40x life size so she reads at the walk's zoom (do not grow her)
  const STRIDE_M = 24;      // metres of trail per step
  const DWELL_M = 160;      // scroll hold at each stop, in metres of scroll, so the bubble can be read
  const NEAR_M = 45;        // she is at a stop within this distance
  const END_NEAR_M = 2;     // the last stop (summit) only shows when she is really at the end of the trail
  const END_SNAP = 0.05;    // a last stop within this fraction of the end is moved to the very end (and gets no hold)
  const PHOTO_MS = 2600;    // how long the photo pose lasts
  const TURN_S = 0.12;      // time constant of her turn, seconds
  const COLOURS = {
    skin: 0xe8b48a, vest: 0x1f8a8a, tee: 0xf3ead2, shorts: 0x6b7a3a, pack: 0x2f7d4f, pocket: 0x24633d,
    bandana: 0xd23b3b, boots: 0x5a3b22, hat: 0xd9b45a, hair: 0x3a2416, eyes: 0x111111, camera: 0x2b2b2b, ink: 0x1b1b1b,
  };
  const WOWS = ['Wow, beautiful!', 'Snap! What a view!', 'Click! Got it!', 'Look at that!'];
  const HINT = 'Keep scrolling to walk on';
// the end of the trail: a burst bubble with one of these (never the same twice in a row), a 1.2 s jump and a confetti pop
const SUMMIT_WORDS = ['SUMMIT!', 'WE DID IT!', 'TRAIL COMPLETE!'];
const CELEB_MS = 1200, CONF_MS = 1800, CONF_N = 30, JUMPS = 3, JUMP_H = 0.55;   // JUMP_H in her heights-units (1.8 = her height)
const CONF_COLOURS = [0xd23b3b, 0xd9b45a, 0x1f8a8a, 0xfff2b0, 0xf3ead2, 0x6fb394];
  // arrival on every fresh load; the hike page's flag (sessionStorage 'juni-teleport', younger than TELE_MAX_MS) only picks the line
  const TELE_KEY = 'juni-teleport', TELE_MAX_MS = 30000;
  const LEAD_MS = 300, FALL_MS = 1400, BOUNCE_MS = 450, STAY_MS = 4500, DROP_M = 700;   // beam first, then the fall
  const LANDED = ['Landed!', 'Scroll and I\'ll walk it with you.'];   // same words as lines.json walk.landed (came from the guide)
  const TELEPORTED = ['Teleported in!', 'Scroll and I\'ll walk it with you.'];   // opened directly: link, refresh, address bar
  let landed = LANDED, restored = false;   // restored: the page came back from the back-forward cache, no arrival
  addEventListener('pageshow', e => { if (e.persisted) restored = true; }, { once: true });
  // first person is a demo for the team: only the walks named here get the button (add an id to show it on another walk)
  const FIRST_PERSON_WALKS = ['mount_washburn'];
  const FIRST_PERSON = FIRST_PERSON_WALKS.some(w => location.pathname.includes('/' + w + '/'));
  const EYE_M = 3;          // eye above the ground; life size is 1.7 m, a little higher reads better on a 15 m DEM
  // Pitch is the costly knob: once the frame top passes ~100 deg from straight down, MapLibre 4's terrain tile search
  // runs to the horizon for every imagery source (measured on an M4 while walking: pitch 72 / fov 55 ~20 ms a frame,
  // pitch 83 ~60-115 ms). So the gaze rests a little down the trail, and the wide fov still shows ridges and sky.
  const LOOK_DOWN = 18;     // degrees the view centre sits below the horizon (pitch 72)
  const MIN_DOWN = 15;      // "Look up" stops here (pitch 75); standing still costs little at any angle
  const FOV = 55;           // vertical field of view in first person (MapLibre's default 36.9 feels like a telephoto)
  const FAR_M = 60;         // the view centre is never further: the near plane (~distance / 48 at fov 55) must stay under her eye
  const BOB_M = 0.06, SWAY_DEG = 0.5;   // walking head bob and sway, off with reduced motion
  const VIEW_KEY = 'juniView';

  // Page globals are const/let in a classic script, so they are not window properties; typeof throws if the page
  // script died before declaring them.
  try {
    if (typeof THREE !== 'object' || typeof maplibregl !== 'object' || typeof map !== 'object' || !Array.isArray(PROFILE) ||
      typeof TOTAL !== 'number' || typeof current !== 'number' || typeof tick !== 'function' || typeof headingAt !== 'function' ||
      typeof elevAt !== 'function' || typeof layoutSteps !== 'function' || typeof onScroll !== 'function') return;
  } catch (_) { return; }

  const T = THREE, DEG = Math.PI / 180, motion = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => motion.matches;
  const ac = new AbortController();
  const on = (el, ev, fn, opt) => el.addEventListener(ev, fn, Object.assign({ signal: ac.signal }, opt));
  const poke = () => { if (!raf) raf = requestAnimationFrame(tick); };

  // ---- scroll hold: scroll progress 0..1 -> metres, with a DWELL_M plateau at every stop ---------------------------
  // The last stop, when it sits within END_SNAP of the end, is the summit: it moves to TOTAL, has no hold and a tiny radius,
  // so its bubble appears only when the scroll bottoms out. Every other stop keeps a DWELL_M hold. s.orig is the card's own
  // data-at distance (cardAt finds the card by it). Zero stops: no holds, distAt is a straight line.
  // shortcut: two cards with the same data-at share one card position; fine for the kit's walks, split them if one appears.
  const stops = [...document.querySelectorAll('.step')]
    .map((el, i) => ({ el, at: +el.dataset.at * TOTAL, orig: +el.dataset.at * TOTAL, wow: WOWS[i % WOWS.length], hold: DWELL_M, near: NEAR_M, end: false }))
    .filter(s => Number.isFinite(s.at)).sort((a, b) => a.at - b.at);
  const last = stops[stops.length - 1];
  if (last && last.at >= TOTAL * (1 - END_SNAP)) { last.at = TOTAL; last.hold = 0; last.near = END_NEAR_M; last.end = true; }
  const RAW = (TOTAL + stops.reduce((n, s) => n + s.hold, 0)) || 1;
  function distAt(pr) {
    const raw = Math.max(0, Math.min(1, pr)) * RAW; let off = 0;
    for (const s of stops) {
      if (raw < s.at + off) return raw - off;
      if (raw < s.at + off + s.hold) return s.at;
      off += s.hold;
    }
    return Math.min(TOTAL, raw - off);
  }
  function cardAt(f) {      // where a card sits on the scroll track: a stop's card in the middle of its hold (the end card at the very end)
    const d = f * TOTAL; let raw = d;
    for (const s of stops) {
      if (Math.abs(s.orig - d) < 1e-6) return s.end ? 1 : (raw + s.hold / 2) / RAW;
      if (s.at < d) raw += s.hold;
    }
    return raw / RAW;
  }

  // ---- view the page camera reads: flip = walking back, orbit/tilt = the viewer's own angle ----------------------
  const MAX_PITCH = 68;   // above this the horizon pulls in far terrain tiles and the map lags
  const MAX_TILT = MAX_PITCH - 55;
  let flip = 0, orbit = 0, tilt = 0, fp = false;
  function turn(dOrbit, dTilt) {
    orbit = ((orbit + dOrbit + 540) % 360) - 180;
    tilt = fp ? Math.max(-25, Math.min(LOOK_DOWN - MIN_DOWN, tilt + dTilt)) : Math.max(-35, Math.min(MAX_TILT, tilt + dTilt));
    poke();
  }
  window.Juni = { version: JUNI_VERSION, maxPitch: MAX_PITCH, stops: stops.map(s => ({ at: s.at, hold: s.hold, near: s.near, end: s.end })), distAt, cardAt,
    sizePx: () => size, get yaw() { return flip + orbit; }, pitch: p => Math.max(20, Math.min(MAX_PITCH, p + tilt)),
    get firstPerson() { return fp; }, summitWords: SUMMIT_WORDS, get celebrating() { return !!celeb; }, celebCount: 0, celebAt: null };

  // ---- DOM: camera buttons, speech bubble, a live region for screen readers ---------------------------------------
  const css = document.createElement('style');
  css.id = 'juniCss';
  css.textContent = `
#juniCam{position:fixed;z-index:6;right:max(16px,env(safe-area-inset-right,0px));top:calc(env(safe-area-inset-top,0px) + 108px);display:flex;flex-direction:column;gap:6px}
#juniCam button{min-height:36px;padding:0 12px;font:600 13px/1 var(--body,system-ui),sans-serif;color:var(--text,#f2efe9);background:var(--panel,rgba(16,20,24,.82));border:1px solid var(--line,#2a333b);border-radius:10px;cursor:pointer;backdrop-filter:blur(6px)}
#juniCam button:hover{border-color:var(--sand,#6fb394)}
#juniCam button:focus-visible{outline:2px solid var(--text,#f2efe9);outline-offset:2px}
@media (pointer:coarse){#juniCam button{min-height:44px}}
#juniCamBtns{display:contents}
#juniCam .jt{display:none}
/* phone: one small View button under the season pills (a free band); the six buttons open as a row under it, never over the story card, HUD, seasons or strip */
@media (max-width:640px){#juniCam{top:calc(env(safe-area-inset-top,0px) + 126px);left:max(12px,env(safe-area-inset-left,0px));right:max(12px,env(safe-area-inset-right,0px));align-items:flex-end;gap:4px}#juniCam button{min-height:40px;padding:0 10px;font-size:12px}#juniCam .jt{display:block}#juniCamBtns{display:none;flex-flow:row wrap;justify-content:flex-end;gap:4px}#juniCam.open #juniCamBtns{display:flex}}
#juniBubble{position:fixed;left:0;top:0;z-index:5;pointer-events:none;will-change:transform}
#juniBubble[hidden]{display:none}
/* manga bubble: mirrors app/public/juni/juni2d.js (paper, ink outline, tail, burst, sound-effect heading) */
#juniBubble .jb{position:relative;width:max-content;max-width:min(250px,calc(100vw - 32px));box-sizing:border-box;padding:12px 16px;text-align:center;transform:translate(-50%,calc(-100% - 16px)) rotate(-1deg);transform-origin:50% 100%;
  font:600 14px/1.35 system-ui,sans-serif;color:#1d1a17}
#juniBubble .jb.burst{padding:20px 28px;font-weight:700}
#juniBubble .jb>svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;z-index:-1}
#juniBubble .jb>svg path{fill:#fffdf8;stroke:#1d1a17;stroke-width:2.5px;stroke-linejoin:round;vector-effect:non-scaling-stroke}
#juniBubble b{display:block;font:700 22px/1 "Arial Narrow",Arial,sans-serif;font-stretch:72%;letter-spacing:-.5px;text-transform:uppercase;color:#1d1a17;text-shadow:2px 2px 0 #9be7dc;transform:rotate(-3deg);margin-bottom:4px}
#juniBubble span{display:block}
#juniBubble i{display:block;margin-top:5px;font:600 11px system-ui,sans-serif;color:#555}
#juniSay{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
#juniCam button[aria-pressed=true]{background:var(--sand,#6fb394);border-color:var(--sand,#6fb394);color:#10141a}
#juniBubble.fp{left:50%;top:calc(env(safe-area-inset-top,0px) + 92px);transform:none!important}
#juniBubble.fp .jb{transform:translateX(-50%) rotate(-1deg);max-width:min(360px,80vw)}
#juniShot{position:fixed;inset:0;z-index:4;pointer-events:none;opacity:0}
#juniShot .vf{position:absolute;inset:16% 20%;--c:rgba(255,255,255,.9);background:
  linear-gradient(var(--c),var(--c)) 0 0/34px 3px,linear-gradient(var(--c),var(--c)) 0 0/3px 34px,
  linear-gradient(var(--c),var(--c)) 100% 0/34px 3px,linear-gradient(var(--c),var(--c)) 100% 0/3px 34px,
  linear-gradient(var(--c),var(--c)) 0 100%/34px 3px,linear-gradient(var(--c),var(--c)) 0 100%/3px 34px,
  linear-gradient(var(--c),var(--c)) 100% 100%/34px 3px,linear-gradient(var(--c),var(--c)) 100% 100%/3px 34px;background-repeat:no-repeat;
  filter:drop-shadow(0 0 2px rgba(0,0,0,.6))}
#juniShot .fl{position:absolute;inset:0;background:#fff;opacity:0}`;
  document.head.appendChild(css);

  const cam = document.createElement('div');
  cam.id = 'juniCam'; cam.setAttribute('role', 'group');
  const tog = document.createElement('button');   // phone only (CSS): opens the camera buttons
  tog.type = 'button'; tog.className = 'jt'; tog.textContent = 'View'; tog.title = 'Camera buttons';
  tog.setAttribute('aria-expanded', 'false'); tog.setAttribute('aria-controls', 'juniCamBtns');
  on(tog, 'click', () => tog.setAttribute('aria-expanded', String(cam.classList.toggle('open'))));
  const box = document.createElement('div');
  box.id = 'juniCamBtns';
  cam.append(tog, box);
  const views = document.createElement('button');
  views.type = 'button'; views.textContent = 'First person'; views.title = 'See the trail through Juni\'s eyes (key V)';
  views.setAttribute('aria-pressed', 'false');
  views.hidden = views.disabled = !FIRST_PERSON;
  on(views, 'click', () => setView(!fp));
  box.appendChild(views);
  // [third-person label, its hint, first-person label, its hint, turn, tilt]
  const camButtons = [['Look left', 'Turn the view left', 'Look left', 'Turn your head left', -25, 0],
    ['Look right', 'Turn the view right', 'Look right', 'Turn your head right', 25, 0],
    ['Tilt up', 'Look down from higher', 'Look up', 'Raise your eyes', 0, 8],
    ['Tilt down', 'Look from lower', 'Look down', 'Look down at the trail', 0, -8],
    ['Behind her', 'Reset the view behind Juni', 'Look ahead', 'Look straight along the trail', null, null]].map(([l3, h3, l1, h1, dO, dT]) => {
    const b = document.createElement('button');
    b.type = 'button';
    on(b, 'click', () => (dO === null ? turn(-orbit, -tilt) : turn(dO, dT)));
    box.appendChild(b);
    return { b, l3, h3, l1, h1 };
  });
  function labelButtons() {
    cam.setAttribute('aria-label', fp ? 'Your view as Juni' : 'Camera around Juni');
    for (const c of camButtons) { c.b.textContent = fp ? c.l1 : c.l3; c.b.title = fp ? c.h1 : c.h3; }
    views.setAttribute('aria-pressed', String(fp));
  }
  labelButtons();
  const shot = document.createElement('div');   // first-person photo moment: viewfinder corners and a soft flash
  shot.id = 'juniShot'; shot.setAttribute('aria-hidden', 'true');
  shot.innerHTML = '<div class="vf"></div><div class="fl"></div>';
  const bubble = document.createElement('div');
  bubble.id = 'juniBubble'; bubble.hidden = true; bubble.setAttribute('aria-hidden', 'true');
  bubble.innerHTML = '<div class="jb"><svg focusable="false"><path/></svg><b></b><span></span><i></i></div>';
  const jb = bubble.firstChild, jbPath = jb.firstChild.firstChild, [, elWow, elFact, elHint] = jb.children;
  let jbW = 0, jbH = 0, jbTail = -1;
  // redraw the outline for the box size and tail position (round or burst; no tail in first person)
  function drawBubble(tailX) {
    jbW = jb.offsetWidth; jbH = jb.offsetHeight; jbTail = tailX;
    if (!jbW) return;
    const t = fp ? 0 : 16, burst = jb.classList.contains('burst'), r = Math.min(jbH / 2, 22), f = n => Math.round(n * 10) / 10;
    tailX = fp ? jbW / 2 : Math.max(18, Math.min(jbW - 18, tailX));
    let d;
    if (burst) {
      const n = Math.max(14, Math.round((jbW + jbH) / 18)), cx = jbW / 2, cy = jbH / 2, pts = [];
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 - Math.PI / 2, k = i % 2 ? .9 : i % 4 ? 1.06 : 1.12; pts.push((i ? 'L' : 'M') + f(cx + Math.cos(a) * cx * k) + ',' + f(cy + Math.sin(a) * cy * k)); }
      d = pts.join(' ') + ' Z' + (t ? ' M' + f(tailX - 9) + ',' + f(jbH * .92) + ' L' + f(tailX) + ',' + f(jbH + t) + ' L' + f(tailX + 9) + ',' + f(jbH * .92) + ' Z' : '');
    } else {
      const tl = Math.max(r + 4, Math.min(jbW - r - 22, tailX - 9));
      d = 'M' + r + ',0 H' + f(jbW - r) + ' Q' + jbW + ',0 ' + jbW + ',' + r + ' V' + f(jbH - r) + ' Q' + jbW + ',' + jbH + ' ' + f(jbW - r) + ',' + jbH +
        (t ? ' H' + f(tl + 14) + ' L' + f(tailX + 4) + ',' + f(jbH + t) + ' L' + f(tl) + ',' + jbH : '') + ' H' + r + ' Q0,' + jbH + ' 0,' + f(jbH - r) + ' V' + r + ' Q0,0 ' + r + ',0 Z';
    }
    jb.firstChild.setAttribute('viewBox', '0 0 ' + jbW + ' ' + jbH); jbPath.setAttribute('d', d);
  }
  if (window.ResizeObserver) new ResizeObserver(() => drawBubble(jbTail < 0 ? jbW / 2 : jbTail)).observe(jb);
  elHint.textContent = HINT;
  const say = document.createElement('div');
  say.id = 'juniSay'; say.setAttribute('role', 'status'); say.setAttribute('aria-live', 'polite');
  document.body.append(cam, shot, bubble, say);

  // keys and drag: sideways turns the view; mouse up/down tilts; touch never tilts and never blocks vertical scroll
  const formish = el => el && el.closest && el.closest('input,select,textarea,[contenteditable]');
  on(window, 'keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || formish(e.target)) return;
    if (e.key === 'ArrowLeft') turn(-15, 0); else if (e.key === 'ArrowRight') turn(15, 0);
    else if ((e.key === 'v' || e.key === 'V') && !e.repeat && !views.disabled) setView(!fp);
  });
  let drag = null;
  const stage = document.getElementById('stage') || document.body;
  on(stage, 'pointerdown', e => {
    if (e.button || e.target.closest('button,a,.step,select,input,#juniCam')) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' };
  });
  on(window, 'pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    turn(-(e.clientX - drag.x) * 0.3, drag.touch ? 0 : (e.clientY - drag.y) * 0.2);
    drag.x = e.clientX; drag.y = e.clientY;
  }, { passive: true });
  const endDrag = e => { if (drag && e.pointerId === drag.id) drag = null; };
  on(window, 'pointerup', endDrag); on(window, 'pointercancel', endDrag);

  // ---- the character: every part merged into a few meshes (fill + inverted-hull outline), one shared material each --
  const C = COLOURS, mat = new T.Matrix4(), rot = new T.Matrix4(), one = new T.Vector3(1, 1, 1), tmpC = new T.Color();
  const p = (geo, colour, x, y, z, rx) => ({ geo, colour, x, y, z, rx: rx || 0 });
  function merge(parts, outline) {   // -> one indexed geometry; the outline copy is each part grown 7% about its own centre
    const gs = parts.map(q => {
      mat.makeTranslation(q.x, q.y, q.z).multiply(rot.makeRotationX(q.rx));
      if (outline) mat.scale(one.setScalar(1.07));
      return q.geo.clone().applyMatrix4(mat);
    });
    const nv = gs.reduce((n, g) => n + g.attributes.position.count, 0);
    const ni = gs.reduce((n, g) => n + (g.index ? g.index.count : g.attributes.position.count), 0);
    const pos = new Float32Array(nv * 3), nor = outline ? null : new Float32Array(nv * 3), col = outline ? null : new Float32Array(nv * 3);
    const idx = new (nv > 65535 ? Uint32Array : Uint16Array)(ni);
    let v = 0, k = 0;
    gs.forEach((g, j) => {
      const n = g.attributes.position.count;
      pos.set(g.attributes.position.array, v * 3);
      if (!outline) {
        nor.set(g.attributes.normal.array, v * 3);
        tmpC.setHex(parts[j].colour);   // linear, as the material colour would be
        for (let q = 0; q < n; q++) tmpC.toArray(col, (v + q) * 3);
      }
      if (g.index) for (const x of g.index.array) idx[k++] = x + v; else for (let q = 0; q < n; q++) idx[k++] = v + q;
      v += n; g.dispose();
    });
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3));
    if (!outline) { out.setAttribute('normal', new T.BufferAttribute(nor, 3)); out.setAttribute('color', new T.BufferAttribute(col, 3)); }
    out.setIndex(new T.BufferAttribute(idx, 1));
    return out;
  }
  const geos = [];
  function build(parts) {
    const g = { fill: merge(parts, false), line: merge(parts, true) };
    parts.forEach(q => q.geo.dispose()); geos.push(g.fill, g.line);
    return g;
  }
  const toon = new T.MeshToonMaterial({ vertexColors: true });
  const ink = new T.MeshBasicMaterial({ color: C.ink, side: T.BackSide });
  const flashMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  const root = new T.Group();
  function place(g, parent, x, y) {
    const o = new T.Group(); o.position.set(x, y, 0);
    o.add(new T.Mesh(g.fill, toon), new T.Mesh(g.line, ink)); parent.add(o);
    return o;
  }
  const HY = 1.58;   // head centre; the head's parts are placed relative to it
  const body = build([
    p(new T.CylinderGeometry(0.2, 0.17, 0.5, 14), C.tee, 0, 1.12, 0),
    p(new T.CylinderGeometry(0.215, 0.185, 0.36, 14), C.vest, 0, 1.15, 0),
    p(new T.BoxGeometry(0.34, 0.46, 0.2), C.pack, 0, 1.14, -0.25),
    p(new T.BoxGeometry(0.3, 0.16, 0.06), C.pocket, 0, 1.0, -0.37),
    p(new T.TorusGeometry(0.1, 0.035, 8, 16), C.bandana, 0, 1.4, 0, Math.PI / 2),
    p(new T.SphereGeometry(0.17, 18, 14), C.skin, 0, HY, 0),
    p(new T.SphereGeometry(0.015, 8, 6), C.eyes, -0.06, HY + 0.02, 0.16),
    p(new T.SphereGeometry(0.015, 8, 6), C.eyes, 0.06, HY + 0.02, 0.16),
    p(new T.SphereGeometry(0.18, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), C.hat, 0, HY + 0.06, -0.01),
    p(new T.CylinderGeometry(0.3, 0.3, 0.025, 20), C.hat, 0, HY + 0.06, 0),
    p(new T.SphereGeometry(0.17, 14, 10, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.4), C.hair, 0, HY, -0.025),
    p(new T.CapsuleGeometry(0.035, 0.22, 4, 8), C.hair, -0.17, HY - 0.12, -0.02),
    p(new T.CapsuleGeometry(0.035, 0.22, 4, 8), C.hair, 0.17, HY - 0.12, -0.02),
  ]);
  place(body, root, 0, 0);
  // limbs swing about their top; both legs (and both arms) share one geometry
  const leg = build([
    p(new T.CylinderGeometry(0.085, 0.085, 0.32, 10), C.shorts, 0, -0.16, 0),
    p(new T.CylinderGeometry(0.06, 0.055, 0.36, 10), C.skin, 0, -0.5, 0),
    p(new T.CylinderGeometry(0.065, 0.065, 0.14, 10), C.tee, 0, -0.68, 0),
    p(new T.BoxGeometry(0.11, 0.09, 0.22), C.boots, 0, -0.8, 0.04),
  ]);
  const arm = build([
    p(new T.CylinderGeometry(0.06, 0.055, 0.2, 10), C.tee, 0, -0.1, 0),
    p(new T.CylinderGeometry(0.045, 0.04, 0.3, 10), C.skin, 0, -0.34, 0),
    p(new T.SphereGeometry(0.05, 10, 8), C.skin, 0, -0.52, 0),
  ]);
  const legs = [-1, 1].map(s => place(leg, root, s * 0.09, 0.9));
  const arms = [-1, 1].map(s => place(arm, root, s * 0.27, 1.3));
  // a small camera held in both hands (the raised hands meet at about y 1.59, z 0.4) and its flash
  const prop = place(build([
    p(new T.BoxGeometry(0.2, 0.13, 0.08), C.camera, 0, 0, 0),
    p(new T.CylinderGeometry(0.04, 0.045, 0.07, 12), C.camera, 0, 0, 0.07, Math.PI / 2),
    p(new T.BoxGeometry(0.05, 0.03, 0.02), C.tee, 0.06, 0.05, 0.04),
  ]), root, 0, 1.6);
  prop.position.z = 0.42; prop.visible = false;
  const flashGeo = new T.SphereGeometry(0.14, 10, 8); geos.push(flashGeo);
  const flash = new T.Mesh(flashGeo, flashMat); flash.position.set(0.06, 0.05, 0.08); flash.visible = false; prop.add(flash);

  // arrival effects, in her own units (1.8 = her height): a light beam and a dust ring, both additive (blending 2, side 2: this three.min.js build lacks the named constants and RingGeometry) and hidden until used
  const glow = new T.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0, depthWrite: false, blending: 2, side: 2 });
  const beamGeo = new T.CylinderGeometry(0.8, 0.8, 18, 24, 1, true).translate(0, 9, 0), ringGeo = new T.TorusGeometry(0.6, 0.07, 6, 32).rotateX(Math.PI / 2);
  geos.push(beamGeo, ringGeo);
  const beam = new T.Mesh(beamGeo, glow), ring = new T.Mesh(ringGeo, glow.clone());
  beam.visible = ring.visible = false; ring.position.y = 0.05;
  // confetti: CONF_N small flat boxes (this three.min.js has no Points or InstancedMesh) made once, moved in place each frame (no
  // allocation), shown only while celebrating; one shared geometry and one material per colour
  const confGeo = new T.BoxGeometry(0.3, 0.3, 0.02); geos.push(confGeo);
  const confMats = CONF_COLOURS.map(c => new T.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, side: 2 }));
  const conf = new T.Group(); conf.visible = false;
  const confV = new Float32Array(CONF_N * 3), confMesh = [];
  for (let i = 0; i < CONF_N; i++) {
    const a = Math.random() * Math.PI * 2, r = 0.5 + Math.random() * 1.3;
    confV[i * 3] = Math.cos(a) * r; confV[i * 3 + 1] = 2.6 + Math.random() * 2.2; confV[i * 3 + 2] = Math.sin(a) * r;
    const m = new T.Mesh(confGeo, confMats[i % confMats.length]); m.frustumCulled = false; confMesh.push(m); conf.add(m);
  }
  const scene = new T.Scene(); scene.add(root, beam, ring, conf);
  scene.add(new T.AmbientLight(0xffffff, 0.75));
  const sun = new T.DirectionalLight(0xfff1d6, 1.1); sun.position.set(1.5, 2.5, 2); scene.add(sun);
  const camera = new T.Camera();

  // ---- per-frame state; everything below reuses these objects ------------------------------------------------------
  const ROT_X = new T.Matrix4().makeRotationX(Math.PI / 2), mMap = new T.Matrix4(), mModel = new T.Matrix4();
  const sv = new T.Vector3(), v4 = new T.Vector4(), ll = [0, 0], EARTH = 2 * Math.PI * 6371008.8;
  let renderer = null, dead = false, lastT = 0, yaw = null, amp = 0, pose = 0, prevCur = NaN, hdAt = NaN, hd = 0;
  let celeb = null, wasEnd = false, lastWord = '', size = 0, stop = null, stopT = 0, timer = 0, bx = NaN, by = NaN, arr = null, arrBub = false;
  let rect = map.getCanvas().getBoundingClientRect();
  const lerp = (a, b, t) => a + (b - a) * t, ease = (dt, tau) => 1 - Math.exp(-dt / tau);
  const firstSentence = t => (t.match(/^.*?[.!?](\s|$)/) || [t])[0].trim();

  function lngLatAt(d) {     // same as the page's pointAt, without a new array
    d = Math.max(0, Math.min(TOTAL, d));
    const i = Math.min(PROFILE.length - 2, Math.floor(d / 10)), a = PROFILE[i], b = PROFILE[i + 1];
    const t = Math.max(0, Math.min(1, (d - a[2]) / ((b[2] - a[2]) || 1)));
    ll[0] = a[0] + (b[0] - a[0]) * t; ll[1] = a[1] + (b[1] - a[1]) * t;
    return ll;
  }
  function fillBubble() {
    if (!stop) return;
    const h = stop.el.querySelector('h2'), t = stop.el.querySelector('.txt');
    const fact = (h ? h.textContent.trim() + ': ' : '') + (t ? firstSentence(t.textContent) : '');
    elWow.textContent = stop.wow; elFact.textContent = fact;
    elHint.textContent = stop.end ? '' : HINT;   // nothing further to scroll to at the end
    say.textContent = stop.wow + ' ' + fact;
  }
  function enterStop(s) {
    stop = s; stopT = performance.now(); clearTimeout(timer);
    if (!s) { bubble.hidden = true; say.textContent = ''; if (!arrBub) jb.classList.remove('burst'); return; }
    if (s.end) { let w; do w = SUMMIT_WORDS[Math.floor(Math.random() * SUMMIT_WORDS.length)]; while (w === lastWord && SUMMIT_WORDS.length > 1); lastWord = s.wow = w; }
    jb.classList.toggle('burst', !!s.end);
    fillBubble(); bubble.hidden = false; bx = by = NaN;
    if (fp) {         // her photo, seen through her viewfinder; reduced motion keeps the frame and drops the flash
      shot.animate([{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: PHOTO_MS, easing: 'ease-out' });
      if (!still()) {
        shot.lastChild.animate([{ opacity: 0 }, { opacity: 0.7, offset: 0.15 }, { opacity: 0 }], { duration: 450, delay: 380 });
        jb.animate([{ transform: 'translateX(-50%) translateY(-12px) scale(.7)', opacity: 0 }, { transform: 'translateX(-50%) rotate(-1deg)', opacity: 1 }],
          { duration: 300, easing: 'cubic-bezier(.3,1.5,.5,1)' });
      }
    } else if (!still()) {
      timer = setTimeout(() => map.triggerRepaint(), PHOTO_MS + 30);   // one repaint to lower the camera, not a loop
      jb.animate([{ transform: 'translate(-50%,calc(-100% - 24px)) scale(.3) rotate(-8deg)' }, { transform: 'translate(-50%,calc(-100% - 24px)) rotate(-2deg)' }],
        { duration: 350, easing: 'cubic-bezier(.3,1.6,.5,1)' });
    }
  }
  on(document.getElementById('seasons') || document.body, 'click', () => setTimeout(fillBubble));   // card text changes with the season

  function draw(matrix) {
    const now = performance.now(), dt = lastT ? Math.min(0.1, (now - lastT) / 1000) : 0, rm = still(), cur = current;
    lastT = now;
    if (target > cur + 0.5) flip = 0; else if (target < cur - 0.5) flip = 180;   // turn round as soon as you scroll back
    if (cur !== hdAt) { hdAt = cur; hd = headingAt(cur); }
    const want = hd + flip;
    if (yaw === null || rm) yaw = want; else yaw += (((want - yaw + 540) % 360) - 180) * ease(dt, TURN_S);
    const turning = Math.abs(((want - yaw + 540) % 360) - 180) > 0.3;

    const moved = Math.abs(cur - prevCur) > 0.01; prevCur = cur;
    amp = rm ? 0 : lerp(amp, moved ? 1 : 0, ease(dt, 0.12));
    let near = null;
    if (!arr) { let best = Infinity; for (const s of stops) { const dd = Math.abs(cur - s.at); if (dd < s.near && dd < best) { best = dd; near = s; } } }
    if (near !== stop) enterStop(near);
    const photoT = stop ? now - stopT : Infinity;
    const want1 = stop && (rm || photoT < PHOTO_MS) ? 1 : 0;
    pose = rm ? want1 : lerp(pose, want1, ease(dt, 0.08));
    const flashA = rm || !stop ? 0 : Math.max(0, 1 - Math.abs(photoT - 420) / 120);

    const sw = Math.sin(cur / STRIDE_M * Math.PI) * 0.7 * amp * (1 - pose);
    legs[0].rotation.x = sw; legs[1].rotation.x = -sw;
    arms[0].rotation.x = lerp(-sw * 0.8, -2.2, pose); arms[1].rotation.x = lerp(sw * 0.8, -2.2, pose);
    arms[0].rotation.z = 0.35 * pose; arms[1].rotation.z = -0.35 * pose;
    let drop = 0, rise = 0;     // arrival: metres of sky above her, arms-up amount
    if (arr && !rm) {
      const t = now - arr.t0, f = Math.min(1, Math.max(0, (t - LEAD_MS) / FALL_MS)), since = t - LEAD_MS - FALL_MS;
      drop = DROP_M * (1 - f * f); rise = f < 1 ? 1 : Math.max(0, 1 - since / 250);
      const sq = since > 0 && since < BOUNCE_MS ? Math.sin(since / BOUNCE_MS * Math.PI * 2) * (1 - since / BOUNCE_MS) : 0;
      root.scale.set(1 + 0.1 * sq, 1 - 0.2 * sq, 1 + 0.1 * sq);
      const ba = (since < 0 ? Math.min(1, t / 250) : Math.max(0, 1 - since / 500)) * 0.5;
      beam.visible = ba > 0.002; glow.opacity = ba;
      const ra = since > 0 && since < 700 ? 1 - since / 700 : 0;
      ring.visible = ra > 0; if (ra > 0) { ring.scale.setScalar(1 + (1 - ra) * 7); ring.material.opacity = ra * 0.7; }
      if (since > 0 && !arrBub) { arrBub = true; jb.classList.add('burst'); elWow.textContent = landed[0]; elFact.textContent = landed[1]; elHint.textContent = ''; say.textContent = landed.join(' '); }
      arms[0].rotation.x = lerp(arms[0].rotation.x, -3.0, rise); arms[1].rotation.x = lerp(arms[1].rotation.x, -3.0, rise);
      arms[0].rotation.z = lerp(arms[0].rotation.z, 0.5, rise); arms[1].rotation.z = lerp(arms[1].rotation.z, -0.5, rise);
      legs[0].rotation.x = 0.3 * rise; legs[1].rotation.x = -0.2 * rise;
    }
    // the end of the trail: edge-triggered, never during the arrival, in first person or with reduced motion (then only the bubble)
    const endNow = cur >= TOTAL - END_NEAR_M;
    if (endNow !== wasEnd) { wasEnd = endNow; if (endNow && !arr && !fp && !rm) { celeb = { t0: now }; Juni.celebCount++; } }
    let jump = 0, spin = 0;
    if (celeb && (fp || rm)) celeb = null;
    if (celeb) {
      const t = Juni.celebAt === null ? now - celeb.t0 : Juni.celebAt;
      if (t >= CONF_MS) celeb = null;
      else {
        const f = Math.min(1, t / CELEB_MS), up = f < 1 ? Math.min(1, t / 120) : Math.max(0, 1 - (t - CELEB_MS) / 150);
        jump = Math.abs(Math.sin(f * Math.PI * JUMPS)) * JUMP_H * (1 - 0.3 * f);
        spin = (1 - Math.pow(1 - f, 3)) * Math.PI * 2;   // one turn, easing out, ends facing where she began
        for (let k = 0; k < 2; k++) { arms[k].rotation.x = lerp(arms[k].rotation.x, -3.0, up); arms[k].rotation.z = lerp(arms[k].rotation.z, (k ? -0.55 : 0.55), up); legs[k].rotation.x = lerp(legs[k].rotation.x, k ? -0.35 : 0.35, up * (jump > 0.05 ? 1 : 0)); }
        const ts = t / 1000, a = t < CONF_MS - 500 ? 1 : (CONF_MS - t) / 500;
        for (let i = 0; i < CONF_N; i++) { const m = confMesh[i]; m.position.set(confV[i * 3] * ts, 1.9 + confV[i * 3 + 1] * ts - 4.5 * ts * ts, confV[i * 3 + 2] * ts); m.rotation.set(ts * (3 + i % 5), ts * (4 + i % 3), 0); }
        for (const cm of confMats) cm.opacity = a;
        conf.visible = true;
      }
    }
    if (!celeb && conf.visible) conf.visible = false;
    prop.visible = pose > 0.6 && !celeb; flash.visible = flashA > 0; flashMat.opacity = flashA * 0.9;
    flash.scale.setScalar(0.6 + flashA);
    root.position.y = Math.abs(Math.cos(cur / STRIDE_M * Math.PI)) * 0.04 * amp * (1 - pose) + jump;
    root.rotation.y = Math.PI - yaw * DEG + spin;

    // model matrix: mercator position, metres -> mercator units, y up -> z up (no new objects per frame)
    const q = lngLatAt(cur), lat = q[1] * DEG, el = map.queryTerrainElevation(q) ?? elevAt(cur);
    const unit = 1 / (EARTH * Math.cos(lat)), s = unit * HEIGHT_M / 1.8;
    const mx = (180 + q[0]) / 360, my = (180 - Math.log(Math.tan(Math.PI / 4 + lat / 2)) / DEG) / 360, mz = el * unit + drop * unit;
    mModel.makeTranslation(mx, my, mz).scale(sv.set(s, -s, s)).multiply(ROT_X);
    mMap.fromArray(matrix);
    camera.projectionMatrix.copy(mMap).multiply(mModel);
    v4.set(mx, my, mz, 1).applyMatrix4(mMap); const sy0 = v4.y / v4.w; v4.set(mx, my, mz + 1.8 * s, 1).applyMatrix4(mMap);
    size = Math.abs(v4.y / v4.w - sy0) * 0.5 * rect.height;   // her on-screen height in px (verify-juni-walk reads it)
    if (!fp) { renderer.resetState(); renderer.render(scene, camera); }   // in first person she is the camera

    if ((stop || arrBub) && !fp) {     // the bubble sits over her head, projected with the same matrix
      v4.set(mx, my, mz + 2.15 * s, 1).applyMatrix4(mMap);
      if (v4.w <= 0) bubble.hidden = true;
      else {
        const x = rect.left + (v4.x / v4.w * 0.5 + 0.5) * rect.width, y = rect.top + (0.5 - v4.y / v4.w * 0.5) * rect.height;
        bubble.hidden = false;
        if (Math.abs(x - bx) > 0.5 || Math.abs(y - by) > 0.5 || bx !== bx) {
          bx = x; by = y;
          const w = jb.offsetWidth, h = jb.offsetHeight, m = 14, vw = window.innerWidth, hw = Math.min(w / 2 + m, vw / 2);   // keep it on screen
          const cx = Math.max(hw, Math.min(vw - hw, x)), cy = Math.max(h + 16 + m, y);
          bubble.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`;
          if (Math.abs(x - cx + w / 2 - jbTail) > 0.5) drawBubble(x - cx + w / 2);
        }
      }
    }
    // keep drawing only while something animates on its own (turn, pose change, flash, legs settling)
    if (turning || (pose > 0.002 && pose < 0.998) || flashA > 0 || (stop && photoT < 600) || (arr && !rm) || celeb || (amp > 0.01 && !moved)) map.triggerRepaint();
  }

  // every fresh load plays it (never from the bfcache, never in first person: no one to watch). The flag is read and
  // removed, and only chooses the line. Scrolling, wheel, touch or keys end it at once and never lock scroll.
  function arrive() {
    let t = 0;
    try { t = +sessionStorage.getItem(TELE_KEY); sessionStorage.removeItem(TELE_KEY); } catch (_) {}
    if (fp || dead || restored) return;
    landed = Date.now() - t < TELE_MAX_MS && t <= Date.now() + 1000 ? LANDED : TELEPORTED;
    arr = { t0: performance.now() }; lastT = 0;
    if (still()) { arrBub = true; jb.classList.add('burst'); elWow.textContent = landed[0]; elFact.textContent = landed[1]; elHint.textContent = ''; say.textContent = landed.join(' '); }
    timer = setTimeout(endArrival, still() ? STAY_MS : LEAD_MS + FALL_MS + STAY_MS);
    const y0 = scrollY;   // the browser's own scroll restore fires a scroll event on load: only a real move counts
    for (const ev of ['wheel', 'touchmove', 'keydown']) on(window, ev, endArrival, { passive: true });
    on(window, 'scroll', () => { if (Math.abs(scrollY - y0) > 2) endArrival(); }, { passive: true });
    map.triggerRepaint();
  }
  function endArrival() {
    if (!arr) return;
    arr = null; arrBub = false; jb.classList.remove('burst'); clearTimeout(timer);
    root.scale.set(1, 1, 1); beam.visible = ring.visible = false;
    elHint.textContent = HINT; say.textContent = '';
    if (!stop) bubble.hidden = true; else fillBubble();
    poke(); map.triggerRepaint();
  }
  const layer = {
    id: 'juni', type: 'custom', renderingMode: '3d',
    onAdd(m, gl) {
      try {
        renderer = new T.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
        renderer.autoClear = false;
      } catch (e) { fail(e); }
    },
    render(gl, matrix) {
      if (!renderer || dead) return;
      try { draw(matrix); } catch (e) { fail(e); }
    },
    onRemove() { dispose(); },
  };
  // ---- first person: put the camera at her eye. queryTerrainElevation in MapLibre 4 is relative to the current
  // centre's elevation, so only differences are used, all read in the same frame. The view ray leaves the eye
  // LOOK_DOWN - tilt degrees below the horizon; where it meets the ground becomes the map centre.
  const jumpTo = map.jumpTo, eyeLL = [0, 0], probe = [0, 0], baseMaxZoom = map.getMaxZoom(), baseFov = map.transform.fov;
  function fpCamera(o) {
    const cur = current, q = lngLatAt(cur), rm = still();
    eyeLL[0] = q[0]; eyeLL[1] = q[1];
    const g0 = map.queryTerrainElevation(eyeLL);
    if (g0 === null || !Number.isFinite(g0)) throw new Error('no terrain');
    const ph = cur / STRIDE_M * Math.PI;
    const eye = g0 + EYE_M + (rm ? 0 : Math.abs(Math.sin(ph)) * BOB_M * 2 - BOB_M);
    // look where the feet go: the page aims at the trail 60-260 m on, which cuts across switchbacks into the hillside
    if (cur !== hdAt) { hdAt = cur; hd = headingAt(cur); }
    const lat = eyeLL[1] * DEG, cl = Math.cos(lat);
    let sx = 0, sy = 0;
    for (let k = 5; k <= 40; k += 5) {
      const from = Math.max(0, Math.min(cur, TOTAL - k)), a = lngLatAt(from), ax = a[0], ay = a[1], c = lngLatAt(from + k);
      const dx = (c[0] - ax) * cl, dy = c[1] - ay, n = Math.hypot(dx, dy) || 1;
      sx += dx / n; sy += dy / n;
    }
    const dh = ((Math.atan2(sx, sy) / DEG - hd + 540) % 360) - 180;
    const bearing = o.bearing + dh + (rm ? 0 : Math.sin(ph) * SWAY_DEG), b = bearing * DEG;
    const kx = Math.sin(b) / (111320 * cl), ky = Math.cos(b) / 110540;   // degrees per metre along the view
    const t = Math.tan(Math.max(MIN_DOWN, LOOK_DOWN - tilt) * DEG);
    let d0 = 0, r0 = EYE_M, hitD = FAR_M, hitAlt = NaN;
    for (let d = 3; d < FAR_M * 1.3; d *= 1.3) {
      const dd = Math.min(d, FAR_M);
      probe[0] = eyeLL[0] + kx * dd; probe[1] = eyeLL[1] + ky * dd;
      const g = map.queryTerrainElevation(probe), r = eye - dd * t - g;   // ray height above the ground
      if (r <= 0) { const f = r0 / (r0 - r); hitD = d0 + (dd - d0) * f; hitAlt = eye - hitD * t; break; }
      if (dd === FAR_M) hitAlt = g;   // ground falls away: look at the ground FAR_M ahead, a little steeper
      d0 = dd; r0 = r;
    }
    probe[0] = eyeLL[0] + kx * hitD; probe[1] = eyeLL[1] + ky * hitD;
    const c = map.calculateCameraOptionsFromTo(eyeLL, eye, probe, hitAlt);
    o.center = c.center; o.zoom = c.zoom; o.pitch = Math.min(c.pitch, map.getMaxPitch()); o.bearing = bearing;
  }
  map.jumpTo = function (o, e) {
    if (fp && o && o.center) try { fpCamera(o); } catch (err) { console.warn('First person is off; back to third person.', err); views.disabled = true; setView(false); }
    return jumpTo.call(this, o, e);
  };
  let aheadDash;
  function setView(first) {
    fp = !!first && !views.disabled;
    orbit = 0; tilt = 0;
    map.setMaxZoom(fp ? 24 : baseMaxZoom);   // the eye camera sits under 10 m from its centre: zoom 23 to 24
    map.transform.fov = fp ? FOV : baseFov;  // shortcut: transform.fov is not public API in MapLibre 4; recheck on upgrade
    // the eye camera sits at zoom 21-24, so MapLibre builds ~120 terrain tiles a frame. Capping them at z20 saves ~20%
    // (M4, walking: 41 vs 50 ms); z16 would save 45% but breaks the route line into dots. shortcut: private field
    if (map.terrain && map.terrain.sourceCache) map.terrain.sourceCache.maxzoom = fp ? 20 : 22;   // 22: MapLibre 4's own value
    // seen from eye level the dashes of the route line stretch into long blobs; a solid line reads as the path
    if (map.getLayer('ahead')) {
      if (aheadDash === undefined) aheadDash = map.getPaintProperty('ahead', 'line-dasharray');
      map.setPaintProperty('ahead', 'line-dasharray', fp ? undefined : aheadDash);
    }
    bubble.classList.toggle('fp', fp); bubble.style.transform = ''; bx = NaN; drawBubble(jbW / 2);
    if (stop) bubble.hidden = false;
    labelButtons();
    try { sessionStorage.setItem(VIEW_KEY, fp ? 'first' : 'third'); } catch (_) {}
    poke(); map.triggerRepaint();
  }
  const hikerDot = vis => { for (const id of ['hiker', 'hikerHalo']) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis); };
  function dispose() {
    geos.forEach(g => g.dispose()); toon.dispose(); ink.dispose(); flashMat.dispose(); glow.dispose(); confMats.forEach(m => m.dispose()); ring.material.dispose();
    if (renderer) { renderer.dispose(); renderer = null; }   // the GL context belongs to the map: never lose it here
  }
  function fail(e) {         // Juni leaves; the page goes back to its own hiker dot and plain scroll
    if (dead) return;
    dead = true;
    console.warn('Juni is off; the walk works without her.', e);
    setTimeout(() => {
      ac.abort(); clearTimeout(timer);
      css.remove(); cam.remove(); shot.remove(); bubble.remove(); say.remove();
      try { if (fp) setView(false); map.jumpTo = jumpTo; } catch (_) {}
      delete window.Juni; fp = false;
      try { if (map.getLayer('juni')) map.removeLayer('juni'); else dispose(); hikerDot('visible'); } catch (_) {}
      dispatchEvent(new Event('resize')); onScroll();   // the page and the end-card block re-place the cards
    });
  }
  on(window, 'resize', () => { rect = map.getCanvas().getBoundingClientRect(); bx = NaN; });
  map.on('resize', () => { rect = map.getCanvas().getBoundingClientRect(); bx = NaN; });
  on(motion, 'change', () => map.triggerRepaint());
  function add() {
    if (dead) return;
    try { map.addLayer(layer); hikerDot('none'); } catch (e) { fail(e); return; }
    let saved = null;
    try { saved = sessionStorage.getItem(VIEW_KEY); } catch (_) {}
    if (saved === 'first' && FIRST_PERSON) setView(true);
    arrive();
  }
  dispatchEvent(new Event('resize')); onScroll();   // the page and the end-card block re-place the cards with the holds
  if (map.loaded() || map.isStyleLoaded()) add(); else map.once('load', add);
})();
