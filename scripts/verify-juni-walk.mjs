#!/usr/bin/env node
// Browser check that Juni works on a patched walk (desktop 1400x800 and phone 390x844). Works from any folder.
//   node scripts/verify-juni-walk.mjs <walk_id> [--port 5311 | --base http://localhost:5311] [--out <folder>]
//   node scripts/verify-juni-walk.mjs --all   [same options]    every walk whose page has the patch, one after the other
// Without --port/--base it serves walks/ itself on a free port. Needs Playwright: PLAYWRIGHT_DIR or app/node_modules.
// Prints one `ok`/`FAIL` line per check, then ONE summary line per walk (PASS or FAIL) to paste into a report.
// Exit 1 if any walk fails. Headless frames are slow, so positions are set directly (target = current, then tick()).
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { mkdirSync, readFileSync, existsSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const walksDir = join(root, 'walks')
const args = process.argv.slice(2)
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined }
const valueArgs = new Set(['--base', '--port', '--out'].map(n => args.indexOf(n) + 1).filter(i => i > 0))
const idArg = args.find((a, i) => !a.startsWith('--') && !valueArgs.has(i))
const all = args.includes('--all')
if (!idArg && !all) { console.error('usage: verify-juni-walk.mjs <walk_id> | --all [--port n | --base url] [--out dir]'); process.exit(2) }
const pwDir = [process.env.PLAYWRIGHT_DIR, join(root, 'app/node_modules/playwright'), resolve('app/node_modules/playwright')].find(d => d && existsSync(d))
if (!pwDir) { console.error('Playwright not found: run `npm --prefix app install` or set PLAYWRIGHT_DIR'); process.exit(2) }
const { chromium } = createRequire(import.meta.url)(pwDir)

let base = opt('--base') ? opt('--base').replace(/\/$/, '') : opt('--port') ? `http://localhost:${opt('--port')}` : ''
let server = null
if (!base) {   // serve walks/ ourselves on a free port
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png' }
  server = createServer((q, s) => {
    const f = join(walksDir, normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^(\.\.[/\\])+/, ''))
    if (!f.startsWith(walksDir) || !existsSync(f) || !statSync(f).isFile()) { s.statusCode = 404; return s.end() }
    s.setHeader('content-type', mime[extname(f)] || 'application/octet-stream'); s.end(readFileSync(f))
  })
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${server.address().port}`
}
const outRoot = resolve(opt('--out') || join(tmpdir(), 'juni-check'))
const patched = id => existsSync(join(walksDir, id, 'index.html')) && readFileSync(join(walksDir, id, 'index.html'), 'utf8').includes('<!-- walk juni -->')
const ids = all ? Object.keys(JSON.parse(readFileSync(join(walksDir, 'manifest.json'), 'utf8')).walks).filter(patched) : [idArg]
const firstPersonWalks = (readFileSync(join(walksDir, '_shared/juni/juni.js'), 'utf8').match(/FIRST_PERSON_WALKS = \[([^\]]*)\]/)?.[1].match(/[\w-]+/g)) || []
const GL = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
const noise = t => /404|Failed to load resource/.test(t)   // known tile 404s on walks without z15 imagery

async function verify(b, id) {
  const out = join(outRoot, id); mkdirSync(out, { recursive: true })
  const errs = [], fails = [], warns = []; let nChecks = 0
  const check = (name, ok, extra = '') => { nChecks++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${id}: ${name}${extra ? ' ' + extra : ''}`); if (!ok) fails.push(name) }
  const warn = (name, extra = '') => { console.log(`warn ${id}: ${name}${extra ? ' ' + extra : ''}`); warns.push(name) }
  const watch = q => { q.on('console', m => { if (m.type() === 'error' && !noise(m.text())) errs.push(m.text()) }); q.on('pageerror', e => errs.push(e.message)) }
  const url = `${base}/${id}/index.html?season=summer`
  // Wait for Juni's layer, repainting the map while waiting. MapLibre on these pages sometimes stops drawing before its
  // 'load' event (seen in about 1 of 3 headless loads under software WebGL, with or without juni.js); a visitor's first
  // scroll repaints, a headless page never does, so 'load' and Juni's layer never came. Verify then checked without her,
  // or her layer came mid-check and the arrival's "Teleported in" bubble showed between stops (PITFALLS 25).
  const layerUp = q => q.waitForFunction(() => { if (window.map && map.triggerRepaint) map.triggerRepaint(); return !!(window.Juni && map.getLayer('juni')) }, null, { timeout: 90000, polling: 500 })
  const open = async (viewport, extra = {}) => {
    const ctx = await b.newContext({ viewport, ...extra }), q = await ctx.newPage(); watch(q)
    await q.goto(url)
    await layerUp(q).catch(() => {})
    await q.waitForTimeout(1500)
    if (await q.evaluate(() => !!window.Juni)) await q.evaluate(() => window.dispatchEvent(new Event('wheel')))   // end the arrival: stops are off while it plays
    return { ctx, q }
  }
  // put her at distance d (m), wait for a render, return what is on screen
  const at = (q, d) => q.evaluate(d => new Promise(r => {
    const done = () => requestAnimationFrame(() => requestAnimationFrame(() => r(read())))
    const read = () => { const e = document.getElementById('juniBubble'), j = e && e.querySelector('.jb'), bb = j && j.getBoundingClientRect(); return { shown: !!e && !e.hidden, text: e ? e.textContent.trim() : '', pitch: map.getPitch(), size: Juni.sizePx(), rect: bb ? { l: bb.left, r: bb.right, t: bb.top, b: bb.bottom } : null, vw: innerWidth, vh: innerHeight } }
    map.once('render', done); target = current = d; tick(); map.triggerRepaint(); setTimeout(done, 1500)
  }), d)
  const inView = (s, tol = 3) => s.rect && s.rect.l >= -tol && s.rect.t >= -tol && s.rect.r <= s.vw + tol && s.rect.b <= s.vh + tol

  const D = await open({ width: 1400, height: 800 }), p = D.q
  const s = await p.evaluate(() => window.Juni ? ({ juni: true, layer: !!map.getLayer('juni'), total: TOTAL, version: Juni.version, maxPitch: Juni.maxPitch, stops: Juni.stops, btn: (() => { const x = [...document.querySelectorAll('#juniCam button')].find(e => e.textContent === 'First person'); return !!x && !x.hidden && !x.disabled })() }) : { juni: false })
  check('Juni loaded and layer added', s.juni && s.layer)
  if (!s.juni) { await D.ctx.close(); return { id, fails, warns, nChecks, out } }
  check('shared script reports its version', typeof s.version === 'string' && s.version.length > 3, `(${s.version})`)
  check('first-person button only on FIRST_PERSON_WALKS', s.btn === firstPersonWalks.includes(id), `(button ${s.btn})`)
  const N = s.stops.length, lastStop = s.stops[N - 1], T = s.total
  if (!N) warn('zero stops: no bubbles to check')
  // scroll hold: monotonic, from 0 to exactly TOTAL; the last stop at the end carries no hold
  const hold = await p.evaluate(() => { let prev = -1, mono = true; for (let i = 0; i <= 4000; i++) { const v = Juni.distAt(i / 4000); if (v < prev - 1e-9) mono = false; prev = v } return { mono, start: Juni.distAt(0), end: Juni.distAt(1) } })
  check('scroll hold is monotonic, starts at 0 and ends exactly at TOTAL', hold.mono && hold.start === 0 && Math.abs(hold.end - T) < 0.01, `(end ${hold.end.toFixed(2)} of ${T.toFixed(2)} m)`)
  if (N) check('last stop has no hold and a tiny radius (or is a normal stop far from the end)', lastStop.end ? lastStop.hold === 0 && lastStop.near <= 3 && lastStop.at === T : lastStop.at < T * 0.95, JSON.stringify(lastStop))
  check('cards sit inside the scroll track', await p.evaluate(() => [...document.querySelectorAll('.step')].every(e => { const f = Juni.cardAt(+e.dataset.at); return f >= 0 && f <= 1 })))

  // walk the whole trail forward in small steps and around every stop's radius: the bubble must follow the rule, no flicker
  const pts = new Set(); for (let i = 0; i <= 60; i++) pts.add(Math.round(T * i / 60 * 10) / 10)
  for (const st of s.stops) for (const k of [-(st.near + 4), -(st.near - 3), 0, st.near - 3, st.near + 4]) { const d = st.at + k; if (d >= 0 && d <= T) pts.add(Math.round(d * 10) / 10) }
  pts.add(T); const seq = [...pts].sort((a, b) => a - b)
  let wrong = [], flips = 0, prev = null, maxPitch = 0, outside = []
  for (const d of seq) {
    const r = await at(p, d)
    const near = s.stops.some(st => Math.abs(d - st.at) < st.near)
    const edge = s.stops.some(st => Math.abs(Math.abs(d - st.at) - st.near) < 1.5)
    if (!edge && r.shown !== near) wrong.push(`${Math.round(d)}m ${r.shown ? 'shown' : 'hidden'}`)
    if (prev !== null && prev !== r.shown) flips++
    prev = r.shown; maxPitch = Math.max(maxPitch, r.pitch)
    if (r.shown && !inView(r)) outside.push(Math.round(d))
  }
  check('bubble follows the stop radius all along the trail', wrong.length === 0, wrong.slice(0, 4).join(', '))
  check('no hidden/visible flicker between stops', flips <= 2 * N, `(${flips} changes for ${N} stops)`)
  check('bubble stays inside the viewport at 1400x800', outside.length === 0, outside.slice(0, 4).join(', '))
  check(`camera pitch never above MAX_PITCH ${s.maxPitch} (tilt up pressed 8 times)`, await (async () => {
    for (let i = 0; i < 8; i++) await p.getByRole('button', { name: 'Tilt up' }).click()
    const r = await at(p, T * 0.4); return Math.max(maxPitch, r.pitch) <= s.maxPitch + 0.01
  })())
  for (let i = 0; i < 8; i++) await p.getByRole('button', { name: 'Tilt down' }).click()
  await p.getByRole('button', { name: 'Behind her' }).click()

  // size on screen, at the trailhead and at the end
  const sz0 = await at(p, 0); await p.waitForTimeout(300)
  const szA = await p.evaluate(() => Juni.sizePx())
  check('Juni is 20 to 90 px tall at the trailhead (desktop)', szA >= 20 && szA <= 90, `(${szA.toFixed(0)} px)`)
  await p.screenshot({ path: join(out, '0_trailhead.png') })

  // last stop: hidden until the very end of the scroll, shown there. Real scrolling, the page's own easing off.
  if (N && lastStop.end) {
    const before = await at(p, T - Math.min(40, T * 0.05)), beforeShot = join(out, '7_last_before_end.png')
    await p.screenshot({ path: beforeShot })
    check('last-stop bubble hidden just before the end of the trail', !before.shown, before.shown ? JSON.stringify(before.text.slice(0, 40)) : '')
    const sc = await p.evaluate(() => { const m = document.documentElement.scrollHeight - innerHeight; scrollTo(0, m - Math.min(120, m * 0.02)); return m })
    await p.waitForTimeout(400)
    await p.evaluate(() => { current = target; tick() }); await p.waitForTimeout(900)
    const nearEnd = await p.evaluate(() => ({ cur: current, t: TOTAL, bub: !document.getElementById('juniBubble').hidden }))
    check('scrolled to just short of the bottom: not at the end, bubble still hidden', nearEnd.cur < nearEnd.t - 2 && !nearEnd.bub, `(${(nearEnd.t - nearEnd.cur).toFixed(1)} m short)`)
    await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(400)
    await p.evaluate(() => { current = target; tick() }); await p.waitForTimeout(900)
    const end = await p.evaluate(() => { const e = document.getElementById('juniBubble'), j = e.querySelector('.jb').getBoundingClientRect(); return { at: current === TOTAL, shown: !e.hidden, text: e.textContent.trim(), rect: { l: j.left, r: j.right, t: j.top, b: j.bottom }, vw: innerWidth, vh: innerHeight, cards: [...document.querySelectorAll('.step')].map(c => c.getBoundingClientRect()).filter(c => c.bottom > 0 && c.top < innerHeight).map(c => ({ l: c.left, r: c.right, t: c.top, b: c.bottom })) } })
    await p.screenshot({ path: join(out, '8_end.png') })
    check('at the very end of the scroll: distance = TOTAL and the last bubble shows', end.at && end.shown && end.text.length > 5, JSON.stringify(end.text.slice(0, 40)))
    check('end bubble inside the viewport', inView(end))
    const hit = end.cards.find(c => c.l < end.rect.r && c.r > end.rect.l && c.t < end.rect.b && c.b > end.rect.t)
    if (hit) warn('end bubble overlaps a story card (look at 8_end.png)')
    // celebration: heading is a summit word on a burst bubble, a different one each time, the jump plays once per arrival at the end
    const head = () => p.evaluate(() => { const e = document.getElementById('juniBubble'); return { h: e.querySelector('b').textContent, burst: e.querySelector('.jb').classList.contains('burst'), words: Juni.summitWords, n: Juni.celebCount } })
    const h1 = await head()
    check('end bubble: burst style, heading is one of SUMMIT_WORDS', h1.burst && h1.words.includes(h1.h), JSON.stringify(h1.h))
    const mid1 = await at(p, T * 0.5)
    check('not at the end: bubble heading is not a summit word', !mid1.shown || !h1.words.some(w => mid1.text.includes(w)))
    await p.evaluate(() => { Juni.celebAt = 300 })   // freeze the jump at 0.3 s so the frame can be looked at
    await at(p, T); await p.waitForTimeout(600)
    const h2 = await head(), cel = await p.evaluate(() => Juni.celebrating)
    await p.screenshot({ path: join(out, '11_celebration.png') })
    check('back at the end after leaving: celebration plays again', cel && h2.n === h1.n + 1, `(${h1.n} -> ${h2.n})`)
    check('summit word differs from the last one', h2.words.includes(h2.h) && h2.h !== h1.h, `(${h1.h} -> ${h2.h})`)
    await p.evaluate(() => { Juni.celebAt = null }); await p.waitForTimeout(2500)
    check('celebration ends by itself (confetti hidden)', await p.evaluate(() => !Juni.celebrating))
    await at(p, T); await p.waitForTimeout(200)
    check('staying at the end does not replay it', await p.evaluate(n => Juni.celebCount === n, h2.n))
  } else if (N) { warn('last stop is not near the end: treated as a normal stop, nothing special to check') }

  // a stop in the middle: bubble text, screenshots, turning round, camera buttons
  await at(p, T * 0.15); await p.waitForTimeout(2000); await p.screenshot({ path: join(out, '1_walk.png') })
  if (N) {
    const mid = s.stops[Math.floor((N - 1) / 2)]
    const m = await at(p, mid.at); await p.waitForTimeout(700); await p.screenshot({ path: join(out, '2_stop.png') })
    check('bubble shows at a stop', m.shown && m.text.length > 5, JSON.stringify(m.text.slice(0, 50)))
  }
  const y0 = await p.evaluate(() => { current = target = 0.5 * TOTAL; tick(); return Juni.yaw })
  await p.evaluate(t => { target = t; tick() }, 0.5 * T - Math.min(300, T * 0.1)); await p.waitForTimeout(3500)
  check('turns round when scrolling back', await p.evaluate(y0 => Math.abs(Juni.yaw - y0) > 90, y0))
  await p.screenshot({ path: join(out, '3_back.png') })
  await p.getByRole('button', { name: 'Look right' }).click()
  check('camera buttons move the view', await p.evaluate(() => Juni.yaw !== 0))
  await D.ctx.close()

  // phone: the bubble stays on screen at every stop, she is a sensible size, the end bubble shows
  const M = await open({ width: 390, height: 844 }, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 }), m = M.q
  const phoneOut = []
  for (const st of s.stops) { const r = await at(m, st.at); if (!r.shown || !inView(r)) phoneOut.push(`${Math.round(st.at)}m ${r.shown ? 'outside' : 'not shown'}`) }
  check('bubble shows and stays inside the viewport at every stop on a phone (390x844)', phoneOut.length === 0, phoneOut.slice(0, 3).join(', '))
  await at(m, 0); await m.waitForTimeout(300)
  const szP = await m.evaluate(() => Juni.sizePx())
  check('Juni is 20 to 90 px tall at the trailhead (phone)', szP >= 20 && szP <= 90, `(${szP.toFixed(0)} px)`)
  await at(m, N ? lastStop.at : T); await m.waitForTimeout(500); await m.screenshot({ path: join(out, '9_phone_end.png') })
  if (N) { await at(m, s.stops[0].at); await m.waitForTimeout(500); await m.screenshot({ path: join(out, '10_phone_stop.png') }) }
  await M.ctx.close()

  // arrival: flag from the 2D guide or not, scrolling ends it at once, it ends by itself, reduced motion shows the bubble only
  const arrive = async flag => {
    const ctx = await b.newContext({ viewport: { width: 1400, height: 800 } })
    if (flag) await ctx.addInitScript(() => { if (!sessionStorage.getItem('seen-init')) { sessionStorage.setItem('seen-init', '1'); sessionStorage.setItem('juni-teleport', String(Date.now())) } })
    const q = await ctx.newPage(); watch(q); await q.goto(url); await layerUp(q); return q
  }
  const bub = q => q.evaluate(() => { const e = document.getElementById('juniBubble'); return e && !e.hidden ? e.textContent.trim() : '' })
  const landedUp = q => q.waitForFunction(() => /Landed|Teleported/.test(document.getElementById('juniBubble')?.textContent || '') && !document.getElementById('juniBubble').hidden, null, { timeout: 15000 })
  const gone = q => q.waitForFunction(() => document.getElementById('juniBubble').hidden || !/Landed|Teleported/.test(document.getElementById('juniBubble').textContent), null, { timeout: 15000 })
  let q = await arrive(false)
  await q.screenshot({ path: join(out, '4_fall.png') })
  await landedUp(q); await q.waitForTimeout(500); await q.screenshot({ path: join(out, '5_landed.png') })
  check('arrival runs: bubble says Teleported in', /Teleported in/.test(await bub(q)))
  await q.context().close()
  q = await arrive(true); await landedUp(q)
  check('arrival with the flag: bubble says Landed, flag consumed', /Landed/.test(await bub(q)) && await q.evaluate(() => sessionStorage.getItem('juni-teleport') === null))
  await q.mouse.move(700, 400); await q.mouse.wheel(0, 300)
  check('arrival: scrolling ends it at once', await gone(q).then(() => true, () => false))
  await q.context().close()
  q = await arrive(false); await landedUp(q)
  check('arrival ends by itself', await gone(q).then(() => true, () => false))
  await q.context().close()
  const rc = await b.newContext({ viewport: { width: 1400, height: 800 }, reducedMotion: 'reduce' })
  q = await rc.newPage(); watch(q); await q.goto(url); await layerUp(q)
  await q.waitForFunction(() => /Teleported/.test(document.getElementById('juniBubble')?.textContent || '') && !document.getElementById('juniBubble').hidden, null, { timeout: 40000 })
  await q.screenshot({ path: join(out, '6_reduced.png') })
  check('reduced motion: bubble at the trailhead, no animation needed', true)
  if (N && lastStop.end) {   // reduced motion at the end: the bubble only, no celebration
    await q.evaluate(() => window.dispatchEvent(new Event('wheel')))
    const r = await at(q, T)
    const rr = await q.evaluate(() => ({ n: Juni.celebCount, c: Juni.celebrating, h: document.querySelector('#juniBubble b').textContent, w: Juni.summitWords }))
    check('reduced motion at the end: summit bubble, no celebration', r.shown && rr.w.includes(rr.h) && rr.n === 0 && !rr.c, JSON.stringify(rr.h))
  }
  await rc.close()
  check('no console errors (tile 404s ignored)', errs.length === 0, errs.slice(0, 3).join(' | '))
  return { id, fails, warns, nChecks, out }
}

const b = await chromium.launch({ args: GL })
const results = []
for (const id of ids) {   // one walk at a time, one browser, never parallel
  if (!existsSync(join(walksDir, id, 'index.html'))) { results.push({ id, fails: ['no such walk'], warns: [], nChecks: 0, out: '' }); continue }
  try { results.push(await verify(b, id)) } catch (e) { results.push({ id, fails: ['crashed: ' + String(e.message).split('\n')[0]], warns: [], nChecks: 0, out: join(outRoot, id) }) }
}
await b.close(); if (server) server.close()
console.log('')
for (const r of results) console.log(r.fails.length ? `FAIL ${r.id}: ${r.fails.join('; ')} | shots ${r.out}` : `PASS ${r.id}: ${r.nChecks} checks, desktop + phone, ${r.warns.length} warnings${r.warns.length ? ' (' + r.warns.join('; ') + ')' : ''} | shots ${r.out}`)
if (!results.length) console.log('no patched walks found')
process.exit(results.some(r => r.fails.length) || !results.length ? 1 : 0)
