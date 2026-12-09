/* Juni guide: pure logic (no DOM). Loads as a classic script (window.JuniCore) and in node (module.exports, or run in a vm
   context with `self`). Line choice, once-per-step memory, nudge rate limit, first vs returning visit, teleport hand-over,
   and the geometry that keeps Juni and her bubble on screen. Tests: scripts/juni-core.test.mjs. */
(function (root, factory) {
  var api = factory()
  if (typeof module === 'object' && module && module.exports) module.exports = api
  if (root) root.JuniCore = api
})(typeof self !== 'undefined' ? self : typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict'

  var KEYS = {
    muted: 'pf-juni', // localStorage: 'off' = muted
    seen: 'pf-juni-seen', // localStorage: set after the first visit
    said: 'pf-juni-said', // sessionStorage: JSON list of line ids already spoken this visit
    last: 'pf-juni-last', // sessionStorage: JSON {lineId: last text said}
    nudges: 'pf-juni-nudges', // sessionStorage: JSON {lineId: count}
    teleport: 'juni-teleport' // sessionStorage: Date.now() written just before the hand-over to a 3D walk
  }
  var PHONE_MAX = 860 // px: below this Juni docks bottom-left at 64 px (same breakpoint as the app)

  function get(store, key) {
    try { return store ? store.getItem(key) : null } catch (e) { return null }
  }
  function set(store, key, value) {
    try { if (store) store.setItem(key, value) } catch (e) { /* private mode: memory just does not persist */ }
  }
  function readJson(store, key, fallback) {
    var raw = get(store, key)
    if (!raw) return fallback
    try { var v = JSON.parse(raw); return v && typeof v === 'object' ? v : fallback } catch (e) { return fallback }
  }

  /** Entry for an id ("page.step") with its first-or-returning text. Null when unknown. Kept for callers that only want that. */
  function lineFor(lines, id, returning) {
    var entry = lines && lines.lines ? lines.lines[id] : null
    if (!entry) return null
    var text = pickVariant(returning && entry.returning, Math.random) || pickVariant(entry.first, Math.random)
    if (!text) return null
    return { id: id, text: text, sr: entry.sr !== false, burst: entry.burst === true }
  }
  /** A string as is, an array picks one with rng() in [0, 1). Empty gives ''. */
  function pickVariant(v, rng) {
    if (Array.isArray(v)) return v.length ? String(v[Math.min(v.length - 1, Math.floor((rng || Math.random)() * v.length))]) : ''
    return v ? String(v) : ''
  }
  /** The text Juni says for one entry. First time ever: `first`. Already spoken this session: a random `again` variant that
      is not lastText (when 2+ variants); no `again` gives '' (silent). Else a returning visitor gets `returning` (random if an array). */
  function pickLine(entry, o) {
    o = o || {}
    if (!entry) return ''
    var rng = o.rng || Math.random
    if (o.spokenThisSession) {
      var again = Array.isArray(entry.again) ? entry.again : entry.again ? [entry.again] : []
      var pool = again.filter(function (t) { return t !== o.lastText })
      return pickVariant(pool.length ? pool : again, rng)
    }
    var seen = o.seenBefore != null ? o.seenBefore : o.firstTime === false
    return (seen && pickVariant(entry.returning, rng)) || pickVariant(entry.first, rng)
  }
  /** Last text said per id this session, so the next `again` differs. */
  function lastText(session, id) { return readJson(session, KEYS.last, {})[id] || '' }
  function setLastText(session, id, text) {
    var m = readJson(session, KEYS.last, {})
    m[id] = text
    set(session, KEYS.last, JSON.stringify(m))
  }
  /** One repeated line per gap (4 s) per page. */
  function canSpeakAgain(now, lastAt, gapMs) { return !lastAt || now - lastAt >= (gapMs == null ? 4000 : gapMs) }

  function isMuted(local) { return get(local, KEYS.muted) === 'off' }
  function setMuted(local, muted) { set(local, KEYS.muted, muted ? 'off' : 'on') }

  /** Reads "returning?" once and marks the visit as seen; call once per page load. */
  function visit(local) {
    var returning = get(local, KEYS.seen) === '1'
    set(local, KEYS.seen, '1')
    return returning
  }

  function hasSaid(session, id) { return readJson(session, KEYS.said, []).indexOf(id) >= 0 }
  function markSaid(session, id) {
    var list = readJson(session, KEYS.said, [])
    if (!Array.isArray(list)) list = []
    if (list.indexOf(id) < 0) { list.push(id); set(session, KEYS.said, JSON.stringify(list)) }
  }

  function nudgeCount(session, id) { var c = readJson(session, KEYS.nudges, {}); return +c[id] || 0 }
  function canNudge(session, id, max) { return nudgeCount(session, id) < max }
  function countNudge(session, id) {
    var c = readJson(session, KEYS.nudges, {})
    c[id] = (+c[id] || 0) + 1
    set(session, KEYS.nudges, JSON.stringify(c))
    return c[id]
  }
  /** Delay in ms: a number as is, or a [min, max] range picked with rand() in [0, 1). */
  function nudgeDelay(afterMs, rand) {
    if (Array.isArray(afterMs)) return Math.round(afterMs[0] + (afterMs[1] - afterMs[0]) * (rand || Math.random)())
    return afterMs
  }

  /** How long a bubble stays: about 60 ms a character, 3 to 9 s. */
  function readMs(text) { return Math.max(3000, Math.min(9000, 1800 + 60 * String(text || '').length)) }

  function canTeleport(opts) {
    return !!(opts && !opts.muted && !opts.reduced && opts.hikeId && (opts.teleportHikes || []).indexOf(opts.hikeId) >= 0)
  }
  /** The walk page reads the flag once: fresh if younger than maxAgeMs (30 s). */
  function freshTeleport(value, now, maxAgeMs) {
    var t = +value
    return !!t && now - t >= 0 && now - t < (maxAgeMs || 30000)
  }

  function clamp(v, lo, hi) { return hi < lo ? lo : Math.max(lo, Math.min(hi, v)) }

  /** Where Juni stands next to an anchor rect (viewport px). size = {w, h} of her figure, view = {w, h}.
      prefer 'left' | 'right' | 'below' | 'auto'. Feet line up with the anchor's bottom; she points at it.
      Returns {x, y, side, pose, offscreen}. On a phone she docks bottom-left and points up or right. */
  function placeFigure(anchor, size, view, prefer, gap) {
    gap = gap == null ? 8 : gap
    var near = /^near-/.test(prefer || '') // 'near-left|right|below': stay beside the anchor on a phone too (no bottom-left dock)
    if (near) prefer = prefer.slice(5)
    var offscreen = !anchor || anchor.bottom < 0 || anchor.top > view.h || anchor.right < 0 || anchor.left > view.w
    if (view.w < PHONE_MAX && !near) {
      var dock = { x: 8, y: view.h - size.h - 8 }
      var pose = 'point-up'
      if (anchor && !offscreen) {
        var cx = (anchor.left + anchor.right) / 2, cy = (anchor.top + anchor.bottom) / 2
        // mostly sideways from her head -> point right, mostly above -> point up
        pose = cx - (dock.x + size.w / 2) > dock.y - cy ? 'point-r' : 'point-up'
      }
      return { x: dock.x, y: dock.y, side: 'dock', pose: pose, offscreen: false }
    }
    if (!anchor) return { x: 0, y: 0, side: 'none', pose: 'idle', offscreen: true }
    var spaceL = anchor.left - gap, spaceR = view.w - anchor.right - gap
    var side = prefer
    if (!side || side === 'auto') side = spaceL >= size.w ? 'left' : spaceR >= size.w ? 'right' : 'below'
    if (side === 'left' && spaceL < size.w && spaceR >= size.w) side = 'right'
    if (side === 'right' && spaceR < size.w && spaceL >= size.w) side = 'left'
    var x, y, pose2
    var baseY = clamp(anchor.bottom - size.h, 0, view.h - size.h)
    if (side === 'left') { x = anchor.left - gap - size.w; y = baseY; pose2 = 'point-r' }
    else if (side === 'right') { x = anchor.right + gap; y = baseY; pose2 = 'point-l' }
    else { x = (anchor.left + anchor.right) / 2 - size.w / 2; y = anchor.bottom + gap; pose2 = 'point-up'; if (y + size.h > view.h) { y = anchor.top - gap - size.h; pose2 = 'point-up' } }
    return { x: clamp(x, 0, view.w - size.w), y: clamp(y, 0, view.h - size.h), side: side, pose: pose2, offscreen: offscreen }
  }

  /** Bubble box above (or below) Juni's head, always inside the viewport with a margin.
      fig = {x, y, w, h} (her figure), box = {w, h} (bubble), view = {w, h}. tailX is relative to the bubble's left edge. */
  function placeBubble(fig, box, view, margin, tail, prefer) {
    margin = margin == null ? 8 : margin
    tail = tail == null ? 16 : tail
    if (prefer === 'right' && fig.x + fig.w + tail + box.w <= view.w - margin) { // beside her head, tail pointing left; falls back to above
      var hy = fig.y + fig.h * 0.5, by = clamp(hy - box.h / 2, margin, view.h - margin - box.h)
      return { x: fig.x + fig.w + tail * 0.5, y: by, tailX: 0, tailY: clamp(hy - by, 14, box.h - 14), below: false, side: true }
    }
    var headX = fig.x + fig.w / 2
    var x = clamp(headX - box.w * (prefer === 'above-left' ? 0.65 : 0.35), margin, view.w - margin - box.w)
    var below = false
    var y = fig.y - tail - box.h + fig.h * 0.06
    if (y < margin) { below = true; y = fig.y + fig.h * 0.55 + tail }
    y = clamp(y, margin, view.h - margin - box.h)
    var tailX = clamp(headX - x, 18, box.w - 18)
    return { x: x, y: y, tailX: tailX, below: below }
  }

  function r1(n) { return Math.round(n * 10) / 10 }
  /** SVG path for a comic bubble w x h with a tail of length t at tailX (pointing down, or up when below).
      kind 'burst' gives a jagged shout balloon. One outline, so the tail has no seam. */
  function bubblePath(w, h, tailX, below, kind, t, tailY) {
    t = t == null ? 16 : t
    if (typeof tailY === 'number') { // tail on the left edge pointing left, rounded box (also for 'burst')
      var rs = Math.max(6, Math.min(18, h / 2 - 8)), ty = Math.max(rs + 8, Math.min(h - rs - 8, tailY))
      return 'M' + rs + ',0 H' + r1(w - rs) + ' Q' + w + ',0 ' + w + ',' + rs + ' V' + r1(h - rs) + ' Q' + w + ',' + h + ' ' + r1(w - rs) + ',' + h +
        ' H' + rs + ' Q0,' + h + ' 0,' + r1(h - rs) + ' V' + r1(ty + 7) + ' L' + r1(-t) + ',' + r1(ty + 2) + ' L0,' + r1(ty - 7) + ' V' + rs + ' Q0,0 ' + rs + ',0 Z'
    }
    var cx = w / 2, cy = h / 2
    if (kind === 'burst') {
      var n = Math.max(14, Math.round((w + h) / 18)), pts = []
      for (var i = 0; i < n; i++) {
        var a = (i / n) * Math.PI * 2 - Math.PI / 2
        var outer = i % 2 === 0
        var jx = outer ? (i % 4 === 0 ? 1.12 : 1.06) : 0.9
        pts.push((i ? 'L' : 'M') + r1(cx + Math.cos(a) * cx * jx) + ',' + r1(cy + Math.sin(a) * cy * jx))
      }
      var tipB = below ? r1(-t) : r1(h + t), baseB = below ? r1(h * 0.08) : r1(h * 0.92)
      return pts.join(' ') + ' Z M' + r1(tailX - 9) + ',' + baseB + ' L' + r1(tailX) + ',' + tipB + ' L' + r1(tailX + 9) + ',' + baseB + ' Z'
    }
    var r = Math.min(h / 2, 22)
    var tl = Math.max(r + 4, Math.min(w - r - 22, tailX - 9)), tr = tl + 14
    var tipX = r1(tailX + 4)
    var d = 'M' + r + ',0'
    if (below) d += ' H' + r1(tl) + ' L' + tipX + ',' + r1(-t) + ' L' + r1(tr) + ',0'
    d += ' H' + r1(w - r) + ' Q' + w + ',0 ' + w + ',' + r + ' V' + r1(h - r) + ' Q' + w + ',' + h + ' ' + r1(w - r) + ',' + h
    if (!below) d += ' H' + r1(tr) + ' L' + tipX + ',' + r1(h + t) + ' L' + r1(tl) + ',' + h
    return d + ' H' + r + ' Q0,' + h + ' 0,' + r1(h - r) + ' V' + r + ' Q0,0 ' + r + ',0 Z'
  }

  return {
    KEYS: KEYS, PHONE_MAX: PHONE_MAX,
    pickLine: pickLine, lineFor: lineFor, pickVariant: pickVariant, lastText: lastText, setLastText: setLastText, canSpeakAgain: canSpeakAgain, isMuted: isMuted, setMuted: setMuted, visit: visit,
    hasSaid: hasSaid, markSaid: markSaid,
    nudgeCount: nudgeCount, canNudge: canNudge, countNudge: countNudge, nudgeDelay: nudgeDelay,
    readMs: readMs, canTeleport: canTeleport, freshTeleport: freshTeleport,
    placeFigure: placeFigure, placeBubble: placeBubble, bubblePath: bubblePath
  }
})
