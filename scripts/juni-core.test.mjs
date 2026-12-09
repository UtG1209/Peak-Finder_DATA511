// Tests for app/public/juni/guide-core.js (Juni guide logic) and lines.json. Run: node --test scripts/juni-core.test.mjs
// guide-core.js is a browser classic script, so it is run here in a vm context the way a page runs it (self.JuniCore).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const dir = new URL('../app/public/juni/', import.meta.url)
const ctx = { self: {} }
runInNewContext(readFileSync(new URL('guide-core.js', dir), 'utf8'), ctx)
const C = ctx.self.JuniCore
const LINES = JSON.parse(readFileSync(new URL('lines.json', dir), 'utf8'))
const HIKES = JSON.parse(readFileSync(new URL('../data/hikes.json', dir), 'utf8'))

const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m } }

test('loads as a classic script and loads twice without harm', () => {
  assert.equal(typeof C.pickLine, 'function')
  runInNewContext(readFileSync(new URL('guide-core.js', dir), 'utf8'), ctx)
  assert.equal(typeof ctx.self.JuniCore.placeBubble, 'function')
})

test('lines.json has every step of the plan, a first variant each, and real teleport hike ids', () => {
  const need = ['landing', 'choice.find', 'choice.random', 'random.spin', 'random.landed', 'explore.step0', 'explore.step1', 'explore.step2', 'explore.waiting', 'hike.point', 'hike.teleport', 'walk.landed']
  for (const id of need) assert.ok(LINES.lines[id]?.first, `missing line ${id}`)
  for (const [id, l] of Object.entries(LINES.lines)) assert.ok(l.first.length <= 90, `${id} is long`)
  const ids = new Set(HIKES.map((h) => h.id))
  for (const h of LINES.teleportHikes) assert.ok(ids.has(h), `teleport hike ${h} is not in hikes.json`)
})

test('lineFor: returning variant when there is one, sr defaults on', () => {
  assert.equal(C.lineFor(LINES, 'landing', false).text, LINES.lines.landing.first)
  assert.ok([].concat(LINES.lines.landing.returning).includes(C.lineFor(LINES, 'landing', true).text)) // a string or an array of variants
  assert.equal(C.lineFor(LINES, 'landing', false).sr, true)
  assert.equal(C.lineFor(LINES, 'explore.step0', false).sr, false)
  assert.equal(C.lineFor({ lines: { a: { first: 'x' } } }, 'a', true).text, 'x')
  assert.equal(C.lineFor(LINES, 'nope', false), null)
})

const seeded = (...v) => { let i = 0; return () => v[i++ % v.length] }
test('pickLine: first, again, returning, arrays and strings', () => {
  const e = { first: 'F', returning: ['R1', 'R2'], again: ['A1', 'A2', 'A3'] }
  assert.equal(C.pickLine(e, { seenBefore: false }), 'F')
  assert.equal(C.pickLine(e, { firstTime: true }), 'F')
  assert.equal(C.pickLine(e, { seenBefore: true, rng: () => 0 }), 'R1')
  assert.equal(C.pickLine(e, { seenBefore: true, rng: () => 0.99 }), 'R2')
  assert.equal(C.pickLine({ first: 'F', returning: 'R' }, { seenBefore: true }), 'R')
  assert.equal(C.pickLine({ first: 'F' }, { seenBefore: true }), 'F')
  assert.equal(C.pickLine({ first: 'F' }, { spokenThisSession: true }), '') // no `again`: silent
  assert.equal(C.pickLine(e, { spokenThisSession: true, rng: () => 0 }), 'A1')
  assert.equal(C.pickLine({ first: 'F', again: 'only' }, { spokenThisSession: true }), 'only')
  assert.equal(C.pickLine(null, {}), '')
})

test('pickLine: never repeats the last text, deterministic with a seeded rng', () => {
  const e = { first: 'F', again: ['A1', 'A2', 'A3'] }
  for (const last of e.again) for (const r of [0, 0.34, 0.67, 0.99]) {
    assert.notEqual(C.pickLine(e, { spokenThisSession: true, lastText: last, rng: () => r }), last)
  }
  const run = () => { const rng = seeded(0.1, 0.5, 0.9); let last = '', out = []; for (let i = 0; i < 6; i++) { last = C.pickLine(e, { spokenThisSession: true, lastText: last, rng }); out.push(last) } return out.join() }
  assert.equal(run(), run())
  assert.equal(C.pickLine({ first: 'F', again: ['X'] }, { spokenThisSession: true, lastText: 'X' }), 'X') // one variant: nothing else to say
})

test('last text memory and the 4 s repeat gap', () => {
  const s = store()
  assert.equal(C.lastText(s, 'a'), '')
  C.setLastText(s, 'a', 'hi'); C.setLastText(s, 'b', 'yo')
  assert.equal(C.lastText(s, 'a'), 'hi')
  assert.equal(C.canSpeakAgain(10000, 0), true)
  assert.equal(C.canSpeakAgain(13999, 10000), false)
  assert.equal(C.canSpeakAgain(14000, 10000), true)
})

test('lines.json: her own catchphrases sit in the steps that use the new poses', () => {
  const all = (id) => { const l = LINES.lines[id]; return [l.first, ...[].concat(l.returning || []), ...(l.again || [])].join(' | ') }
  assert.match(LINES.lines.landing.first, /^TWEET! Trail time!/)
  assert.match(LINES.lines['choice.intro'].first, /check the compass/)
  assert.match(all('random.landed'), /Look at us up here!/)
  assert.match(all('explore.ready'), /good trail day/)
})

test('lines.json: every key has 3 to 5 `again` variants, each at most 90 characters; returning too', () => {
  for (const [id, l] of Object.entries(LINES.lines)) {
    assert.ok(Array.isArray(l.again) && l.again.length >= 3 && l.again.length <= 5, `${id} needs 3 to 5 again variants`)
    for (const t of [...l.again, ...[].concat(l.returning || [])]) assert.ok(t.length <= 90, `${id}: "${t}" is long`)
    assert.equal(new Set(l.again).size, l.again.length, `${id} has a duplicate`)
  }
})

test('first vs returning visit, once-per-step memory, mute', () => {
  const local = store(), session = store()
  assert.equal(C.visit(local), false)
  assert.equal(C.visit(local), true)
  assert.equal(C.hasSaid(session, 'landing'), false)
  C.markSaid(session, 'landing'); C.markSaid(session, 'landing')
  assert.equal(C.hasSaid(session, 'landing'), true)
  assert.deepEqual(JSON.parse(session.getItem(C.KEYS.said)), ['landing'])
  session.setItem(C.KEYS.said, '{broken')
  assert.equal(C.hasSaid(session, 'landing'), false)
  assert.equal(C.isMuted(local), false)
  C.setMuted(local, true); assert.equal(C.isMuted(local), true)
  C.setMuted(local, false); assert.equal(C.isMuted(local), false)
  assert.equal(C.visit(null), false) // no storage at all
})

test('nudge rate limit and delay', () => {
  const s = store()
  assert.equal(C.canNudge(s, 'explore.waiting', 2), true)
  C.countNudge(s, 'explore.waiting'); C.countNudge(s, 'explore.waiting')
  assert.equal(C.canNudge(s, 'explore.waiting', 2), false)
  assert.equal(C.canNudge(s, 'hike.point', 2), true)
  assert.equal(C.nudgeDelay([25000, 60000], () => 0), 25000)
  assert.equal(C.nudgeDelay([25000, 60000], () => 0.999999), 60000)
  assert.equal(C.nudgeDelay(3000), 3000)
})

test('teleport hand-over: only listed hikes, never muted or reduced motion; walk flag lives 30 s', () => {
  const base = { hikeId: 'mount-washburn', teleportHikes: LINES.teleportHikes, muted: false, reduced: false }
  assert.equal(C.canTeleport(base), true)
  assert.equal(C.canTeleport({ ...base, muted: true }), false)
  assert.equal(C.canTeleport({ ...base, reduced: true }), false)
  assert.equal(C.canTeleport({ ...base, hikeId: 'not-a-hike' }), false) // an id outside the list (all 23 hikes are in it now)
  assert.equal(C.canTeleport({ ...base, teleportHikes: ['mount-washburn'], hikeId: 'half-dome' }), false)
  assert.equal(C.freshTeleport('1000', 30999), true)
  assert.equal(C.freshTeleport('1000', 31000), false)
  assert.equal(C.freshTeleport(null, 5), false)
  assert.equal(C.freshTeleport('2000', 1000), false) // clock went backwards
})

test('readMs stays between 3 and 9 seconds', () => {
  assert.equal(C.readMs(''), 3000)
  assert.equal(C.readMs('x'.repeat(500)), 9000)
})

const view = { w: 1280, h: 800 }, size = { w: 102, h: 140 }
const rect = (left, top, w, h) => ({ left, top, right: left + w, bottom: top + h })

test('placeFigure: stands left of the anchor and points right; flips right near the left edge; feet on the anchor bottom', () => {
  const p = C.placeFigure(rect(400, 300, 120, 44), size, view, 'auto')
  assert.equal(p.side, 'left'); assert.equal(p.pose, 'point-r')
  assert.equal(p.x + size.w + 8, 400); assert.equal(p.y + size.h, 344)
  const q = C.placeFigure(rect(20, 300, 120, 44), size, view, 'auto')
  assert.equal(q.side, 'right'); assert.equal(q.pose, 'point-l')
  const r = C.placeFigure(rect(20, 300, 1240, 44), size, view, 'auto')
  assert.equal(r.side, 'below'); assert.equal(r.pose, 'point-up')
})

test('placeFigure: off-screen anchors hide her; she never leaves the window', () => {
  assert.equal(C.placeFigure(rect(400, -200, 100, 40), size, view, 'auto').offscreen, true)
  assert.equal(C.placeFigure(null, size, view, 'auto').offscreen, true)
  const p = C.placeFigure(rect(400, 10, 100, 30), size, view, 'left')
  assert.ok(p.y >= 0 && p.x >= 0 && p.x + size.w <= view.w)
})

test('placeFigure: docked bottom-left on a phone', () => {
  const phone = { w: 390, h: 780 }, small = { w: 47, h: 64 }
  const p = C.placeFigure(rect(200, 100, 100, 40), small, phone, 'auto')
  assert.equal(p.side, 'dock'); assert.equal(p.x, 8); assert.equal(p.y, 780 - 64 - 8); assert.equal(p.pose, 'point-up')
  assert.equal(C.placeFigure(rect(200, 700, 100, 40), small, phone, 'auto').pose, 'point-r')
})

test('placeBubble stays on screen and drops below when there is no room above', () => {
  const box = { w: 240, h: 60 }
  const a = C.placeBubble({ x: 1240, y: 300, w: 102, h: 140 }, box, view)
  assert.ok(a.x + box.w <= view.w - 8 && a.x >= 8 && a.below === false && a.y + box.h <= 300)
  assert.ok(a.tailX >= 18 && a.tailX <= box.w - 18)
  const b = C.placeBubble({ x: 0, y: 20, w: 102, h: 140 }, box, view)
  assert.equal(b.below, true); assert.ok(b.x >= 8 && b.y >= 8)
})

test('bubblePath: closed paths for both kinds and both tail sides', () => {
  for (const kind of ['round', 'burst']) for (const below of [false, true]) {
    const d = C.bubblePath(240, 60, 80, below, kind, 16)
    assert.match(d, /^M[\d.]/); assert.match(d, /Z$/); assert.doesNotMatch(d, /NaN|undefined/)
  }
  assert.match(C.bubblePath(240, 60, 80, false, 'round', 16), /L84,76/) // tail tip under the bubble
  assert.match(C.bubblePath(240, 60, 80, true, 'round', 16), /L84,-16/) // tail tip above it
})
