// Walk camera: look left and right, tilt up and down, reset (buttons, arrow keys, mouse or touch drag) on every walk page.
// One shared script; pipeline/walks/patch_walk_camera.py adds it and two one-line hooks (heading, pitch) to a page.
// It reads the page's globals (map, tick, raf). If one is missing, it does nothing and the walk works as before.
(function () {
  'use strict';
  const CAMERA_VERSION = '2026-12-10.1';   // patch_walk_camera.py --check reports this; bump it when the hooks change
  try {
    if (typeof map !== 'object' || typeof tick !== 'function' || typeof raf === 'undefined') return;
  } catch (_) { return; }

  const MAX_PITCH = 68;   // above this the horizon pulls in far terrain tiles and the map lags
  const MAX_TILT = MAX_PITCH - 55;
  let orbit = 0, tilt = 0;
  const poke = () => { if (!raf) raf = requestAnimationFrame(tick); };
  function turn(dOrbit, dTilt) {
    orbit = ((orbit + dOrbit + 540) % 360) - 180;
    tilt = Math.max(-35, Math.min(MAX_TILT, tilt + dTilt));
    poke();
  }
  window.WalkCam = { version: CAMERA_VERSION, maxPitch: MAX_PITCH, get yaw() { return orbit; }, pitch: p => Math.max(20, Math.min(MAX_PITCH, p + tilt)) };

  const css = document.createElement('style');
  css.textContent = `
#walkCam{position:fixed;z-index:6;right:max(16px,env(safe-area-inset-right,0px));top:calc(env(safe-area-inset-top,0px) + 108px);display:flex;flex-direction:column;gap:6px}
#walkCam button{min-height:36px;padding:0 12px;font:600 13px/1 var(--body,system-ui),sans-serif;color:var(--text,#f2efe9);background:var(--panel,rgba(16,20,24,.82));border:1px solid var(--line,#2a333b);border-radius:10px;cursor:pointer;backdrop-filter:blur(6px)}
#walkCam button:hover{border-color:var(--sand,#6fb394)}
#walkCam button:focus-visible{outline:2px solid var(--text,#f2efe9);outline-offset:2px}
@media (pointer:coarse){#walkCam button{min-height:44px}}
#walkCamBtns{display:contents}
#walkCam .jt{display:none}
/* phone: one small View button under the season pills; the buttons open as a row under it, never over the story card */
@media (max-width:640px){#walkCam{top:calc(env(safe-area-inset-top,0px) + 126px);left:max(12px,env(safe-area-inset-left,0px));right:max(12px,env(safe-area-inset-right,0px));align-items:flex-end;gap:4px}#walkCam button{min-height:40px;padding:0 10px;font-size:12px}#walkCam .jt{display:block}#walkCamBtns{display:none;flex-flow:row wrap;justify-content:flex-end;gap:4px}#walkCam.open #walkCamBtns{display:flex}}`;
  document.head.appendChild(css);

  const cam = document.createElement('div');
  cam.id = 'walkCam'; cam.setAttribute('role', 'group'); cam.setAttribute('aria-label', 'Camera');
  const tog = document.createElement('button');   // phone only (CSS): opens the camera buttons
  tog.type = 'button'; tog.className = 'jt'; tog.textContent = 'View'; tog.title = 'Camera buttons';
  tog.setAttribute('aria-expanded', 'false'); tog.setAttribute('aria-controls', 'walkCamBtns');
  tog.addEventListener('click', () => tog.setAttribute('aria-expanded', String(cam.classList.toggle('open'))));
  const box = document.createElement('div');
  box.id = 'walkCamBtns';
  cam.append(tog, box);
  for (const [label, hint, dO, dT] of [['Look left', 'Turn the view left', -25, 0], ['Look right', 'Turn the view right', 25, 0],
    ['Tilt up', 'Look down from higher', 0, 8], ['Tilt down', 'Look from lower', 0, -8], ['Reset view', 'Back to the default view', null, null]]) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.title = hint;
    b.addEventListener('click', () => (dO === null ? turn(-orbit, -tilt) : turn(dO, dT)));
    box.appendChild(b);
  }
  document.body.appendChild(cam);

  // keys and drag: sideways turns the view; mouse up/down tilts; touch never tilts and never blocks vertical scroll
  const formish = el => el && el.closest && el.closest('input,select,textarea,[contenteditable]');
  addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || formish(e.target)) return;
    if (e.key === 'ArrowLeft') turn(-15, 0); else if (e.key === 'ArrowRight') turn(15, 0);
  });
  let drag = null;
  const stage = document.getElementById('stage') || document.body;
  stage.addEventListener('pointerdown', e => {
    if (e.button || e.target.closest('button,a,.step,select,input,#walkCam')) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' };
  });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    turn(-(e.clientX - drag.x) * 0.3, drag.touch ? 0 : (e.clientY - drag.y) * 0.2);
    drag.x = e.clientX; drag.y = e.clientY;
  }, { passive: true });
  const endDrag = e => { if (drag && e.pointerId === drag.id) drag = null; };
  addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);
})();
