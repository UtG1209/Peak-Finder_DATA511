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
  // ---- config ----------------------------------------------------------------------------------------------------
  const HEIGHT_M = 75;      // drawn ~40x life size so she reads at the walk's zoom (do not grow her)
  const STRIDE_M = 24;      // metres of trail per step
  const DWELL_M = 160;      // scroll hold at each stop, in metres of scroll, so the bubble can be read
  const NEAR_M = 45;        // she is at a stop within this distance
  const PHOTO_MS = 2600;    // how long the photo pose lasts
  const TURN_S = 0.12;      // time constant of her turn, seconds
  const COLOURS = {
    skin: 0xe8b48a, vest: 0x1f8a8a, tee: 0xf3ead2, shorts: 0x6b7a3a, pack: 0x2f7d4f, pocket: 0x24633d,
    bandana: 0xd23b3b, boots: 0x5a3b22, hat: 0xd9b45a, hair: 0x3a2416, eyes: 0x111111, camera: 0x2b2b2b, ink: 0x1b1b1b,
  };
  const WOWS = ['Wow, beautiful!', 'Snap! What a view!', 'Click! Got it!', 'Look at that!'];
  const HINT = 'Keep scrolling to walk on';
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
  const stops = [...document.querySelectorAll('.step')]
    .map((el, i) => ({ el, at: +el.dataset.at * TOTAL, wow: WOWS[i % WOWS.length] }))
    .filter(s => Number.isFinite(s.at)).sort((a, b) => a.at - b.at);
  const RAW = TOTAL + stops.length * DWELL_M;
  function distAt(pr) {
    const raw = pr * RAW; let off = 0;
    for (const s of stops) {
      if (raw < s.at + off) return raw - off;
      if (raw < s.at + off + DWELL_M) return s.at;
      off += DWELL_M;
    }
    return Math.min(TOTAL, raw - off);
  }
  function cardAt(f) {      // where a card sits on the scroll track: a stop's card in the middle of its hold
    const d = f * TOTAL; let raw = d;
    for (const s of stops) {
      if (Math.abs(s.at - d) < 1e-6) return (raw + DWELL_M / 2) / RAW;
      if (s.at < d) raw += DWELL_M;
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
  window.Juni = { distAt, cardAt, get yaw() { return flip + orbit; }, pitch: p => Math.max(20, Math.min(MAX_PITCH, p + tilt)),
    get firstPerson() { return fp; } };

  // ---- DOM: camera buttons, speech bubble, a live region for screen readers ---------------------------------------
  const css = document.createElement('style');
  css.id = 'juniCss';
  css.textContent = `
#juniCam{position:fixed;z-index:6;right:max(16px,env(safe-area-inset-right,0px));top:calc(env(safe-area-inset-top,0px) + 108px);display:flex;flex-direction:column;gap:6px}
#juniCam button{min-height:36px;padding:0 12px;font:600 13px/1 var(--body,system-ui),sans-serif;color:var(--text,#f2efe9);background:var(--panel,rgba(16,20,24,.82));border:1px solid var(--line,#2a333b);border-radius:10px;cursor:pointer;backdrop-filter:blur(6px)}
#juniCam button:hover{border-color:var(--sand,#6fb394)}
#juniCam button:focus-visible{outline:2px solid var(--text,#f2efe9);outline-offset:2px}
@media (pointer:coarse){#juniCam button{min-height:44px}}
@media (max-width:640px){#juniCam{top:auto;bottom:calc(env(safe-area-inset-bottom,0px) + 162px);left:max(12px,env(safe-area-inset-left,0px));right:max(12px,env(safe-area-inset-right,0px));flex-flow:row wrap;justify-content:center;gap:4px}#juniCam button{padding:0 8px;font-size:12px}}
#juniBubble{position:fixed;left:0;top:0;z-index:5;pointer-events:none;will-change:transform}
#juniBubble[hidden]{display:none}
#juniBubble .jb{position:relative;width:max-content;max-width:230px;transform:translate(-50%,calc(-100% - 24px)) rotate(-2deg);transform-origin:50% 100%;
  font:700 15px/1.25 "Chalkboard SE","Comic Sans MS","Marker Felt",system-ui,sans-serif;color:#1b1b1b;background:#fffbe8;border:3px solid #1b1b1b;border-radius:16px;padding:9px 13px;box-shadow:4px 4px 0 #1b1b1b}
#juniBubble .jb:before,#juniBubble .jb:after{content:"";position:absolute;width:0;height:0;border-style:solid;border-color:transparent;border-right-width:0;border-bottom-width:0}
#juniBubble .jb:before{left:calc(50% - 22px);bottom:-25px;border-width:25px 0 0 22px;border-top-color:#1b1b1b}
#juniBubble .jb:after{left:calc(50% - 15px);bottom:-15px;border-width:17px 0 0 14px;border-top-color:#fffbe8}
#juniBubble b{display:block;color:#c2410c;font-size:17px;letter-spacing:.02em;text-transform:uppercase}
#juniBubble i{display:block;margin-top:5px;font:600 11px system-ui,sans-serif;color:#555}
#juniSay{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
#juniCam button[aria-pressed=true]{background:var(--sand,#6fb394);border-color:var(--sand,#6fb394);color:#10141a}
#juniBubble.fp{left:50%;top:calc(env(safe-area-inset-top,0px) + 92px);transform:none!important}
#juniBubble.fp .jb{transform:translateX(-50%) rotate(-1deg);max-width:min(360px,80vw);text-align:center}
#juniBubble.fp .jb:before,#juniBubble.fp .jb:after{display:none}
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
  const views = document.createElement('button');
  views.type = 'button'; views.textContent = 'First person'; views.title = 'See the trail through Juni\'s eyes (key V)';
  views.setAttribute('aria-pressed', 'false');
  views.hidden = views.disabled = !FIRST_PERSON;
  on(views, 'click', () => setView(!fp));
  cam.appendChild(views);
  // [third-person label, its hint, first-person label, its hint, turn, tilt]
  const camButtons = [['Look left', 'Turn the view left', 'Look left', 'Turn your head left', -25, 0],
    ['Look right', 'Turn the view right', 'Look right', 'Turn your head right', 25, 0],
    ['Tilt up', 'Look down from higher', 'Look up', 'Raise your eyes', 0, 8],
    ['Tilt down', 'Look from lower', 'Look down', 'Look down at the trail', 0, -8],
    ['Behind her', 'Reset the view behind Juni', 'Look ahead', 'Look straight along the trail', null, null]].map(([l3, h3, l1, h1, dO, dT]) => {
    const b = document.createElement('button');
    b.type = 'button';
    on(b, 'click', () => (dO === null ? turn(-orbit, -tilt) : turn(dO, dT)));
    cam.appendChild(b);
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
  bubble.innerHTML = '<div class="jb"><b></b><span></span><i></i></div>';
  const jb = bubble.firstChild, [elWow, elFact, elHint] = jb.children;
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

  const scene = new T.Scene(); scene.add(root);
  scene.add(new T.AmbientLight(0xffffff, 0.75));
  const sun = new T.DirectionalLight(0xfff1d6, 1.1); sun.position.set(1.5, 2.5, 2); scene.add(sun);
  const camera = new T.Camera();

  // ---- per-frame state; everything below reuses these objects ------------------------------------------------------
  const ROT_X = new T.Matrix4().makeRotationX(Math.PI / 2), mMap = new T.Matrix4(), mModel = new T.Matrix4();
  const sv = new T.Vector3(), v4 = new T.Vector4(), ll = [0, 0], EARTH = 2 * Math.PI * 6371008.8;
  let renderer = null, dead = false, lastT = 0, yaw = null, amp = 0, pose = 0, prevCur = NaN, hdAt = NaN, hd = 0;
  let stop = null, stopT = 0, timer = 0, bx = NaN, by = NaN;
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
    say.textContent = stop.wow + ' ' + fact;
  }
  function enterStop(s) {
    stop = s; stopT = performance.now(); clearTimeout(timer);
    if (!s) { bubble.hidden = true; say.textContent = ''; return; }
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
    for (const s of stops) if (Math.abs(cur - s.at) < NEAR_M) { near = s; break; }
    if (near !== stop) enterStop(near);
    const photoT = stop ? now - stopT : Infinity;
    const want1 = stop && (rm || photoT < PHOTO_MS) ? 1 : 0;
    pose = rm ? want1 : lerp(pose, want1, ease(dt, 0.08));
    const flashA = rm || !stop ? 0 : Math.max(0, 1 - Math.abs(photoT - 420) / 120);

    const sw = Math.sin(cur / STRIDE_M * Math.PI) * 0.7 * amp * (1 - pose);
    legs[0].rotation.x = sw; legs[1].rotation.x = -sw;
    arms[0].rotation.x = lerp(-sw * 0.8, -2.2, pose); arms[1].rotation.x = lerp(sw * 0.8, -2.2, pose);
    arms[0].rotation.z = 0.35 * pose; arms[1].rotation.z = -0.35 * pose;
    prop.visible = pose > 0.6; flash.visible = flashA > 0; flashMat.opacity = flashA * 0.9;
    flash.scale.setScalar(0.6 + flashA);
    root.position.y = Math.abs(Math.cos(cur / STRIDE_M * Math.PI)) * 0.04 * amp * (1 - pose);
    root.rotation.y = Math.PI - yaw * DEG;

    // model matrix: mercator position, metres -> mercator units, y up -> z up (no new objects per frame)
    const q = lngLatAt(cur), lat = q[1] * DEG, el = map.queryTerrainElevation(q) ?? elevAt(cur);
    const unit = 1 / (EARTH * Math.cos(lat)), s = unit * HEIGHT_M / 1.8;
    const mx = (180 + q[0]) / 360, my = (180 - Math.log(Math.tan(Math.PI / 4 + lat / 2)) / DEG) / 360, mz = el * unit;
    mModel.makeTranslation(mx, my, mz).scale(sv.set(s, -s, s)).multiply(ROT_X);
    mMap.fromArray(matrix);
    camera.projectionMatrix.copy(mMap).multiply(mModel);
    if (!fp) { renderer.resetState(); renderer.render(scene, camera); }   // in first person she is the camera

    if (stop && !fp) {     // the bubble sits over her head, projected with the same matrix
      v4.set(mx, my, mz + 2.15 * s, 1).applyMatrix4(mMap);
      if (v4.w <= 0) bubble.hidden = true;
      else {
        const x = rect.left + (v4.x / v4.w * 0.5 + 0.5) * rect.width, y = rect.top + (0.5 - v4.y / v4.w * 0.5) * rect.height;
        bubble.hidden = false;
        if (Math.abs(x - bx) > 0.5 || Math.abs(y - by) > 0.5 || bx !== bx) { bx = x; by = y; bubble.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; }
      }
    }
    // keep drawing only while something animates on its own (turn, pose change, flash, legs settling)
    if (turning || (pose > 0.002 && pose < 0.998) || flashA > 0 || (stop && photoT < 600) || (amp > 0.01 && !moved)) map.triggerRepaint();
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
    bubble.classList.toggle('fp', fp); bubble.style.transform = ''; bx = NaN;
    if (stop) bubble.hidden = false;
    labelButtons();
    try { sessionStorage.setItem(VIEW_KEY, fp ? 'first' : 'third'); } catch (_) {}
    poke(); map.triggerRepaint();
  }
  const hikerDot = vis => { for (const id of ['hiker', 'hikerHalo']) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis); };
  function dispose() {
    geos.forEach(g => g.dispose()); toon.dispose(); ink.dispose(); flashMat.dispose();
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
  }
  dispatchEvent(new Event('resize')); onScroll();   // the page and the end-card block re-place the cards with the holds
  if (map.loaded() || map.isStyleLoaded()) add(); else map.once('load', add);
})();
