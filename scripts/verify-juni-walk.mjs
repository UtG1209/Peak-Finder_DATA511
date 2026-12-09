#!/usr/bin/env node
// Browser check that Juni works on one patched walk. Needs the walks served over http (e.g. `python3 -m http.server 5301`
// run inside walks/) and Playwright (app/node_modules, or PLAYWRIGHT_DIR).
//   node scripts/verify-juni-walk.mjs <walk_id> [--base http://localhost:5301] [--out <folder for screenshots>]
// Exit 1 on any failed check. Headless frames are slow, so positions are set directly (target = current, then tick()).
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

const args = process.argv.slice(2)
const id = args.find(a => !a.startsWith('--'))
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined }
if (!id) { console.error('usage: verify-juni-walk.mjs <walk_id> [--base url] [--out dir]'); process.exit(2) }
const base = (opt('--base') || 'http://localhost:5301').replace(/\/$/, '')
const out = resolve(opt('--out') || `juni-check/${id}`)
mkdirSync(out, { recursive: true })
// run `npm --prefix app install` first, or point PLAYWRIGHT_DIR at any folder that holds a playwright install
const { chromium } = createRequire(import.meta.url)(resolve(process.env.PLAYWRIGHT_DIR || 'app/node_modules/playwright'))

const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errs = [], fails = []
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${extra ? ' ' + extra : ''}`); if (!ok) fails.push(name) }
const p = await (await b.newContext({ viewport: { width: 1400, height: 800 } })).newPage()
p.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errs.push(m.text()) })
p.on('pageerror', e => errs.push(e.message))
await p.goto(`${base}/${id}/index.html?season=summer`)
await p.waitForFunction(() => window.map && map.getLayer && map.getSource('hiker'), null, { timeout: 40000 })
await p.waitForTimeout(4000)
const go = d => p.evaluate(d => { target = current = d; tick() }, d)

const s = await p.evaluate(() => ({ juni: !!window.Juni, layer: !!map.getLayer('juni'), total: TOTAL, stops: [...document.querySelectorAll('.step')].map(e => +e.dataset.at * TOTAL) }))
check('Juni loaded and layer added', s.juni && s.layer)
check('has checkpoint stops', s.stops.length > 0, `(${s.stops.length})`)
if (!s.juni) { await b.close(); process.exit(1) }

await go(s.total * 0.15); await p.waitForTimeout(2500); await p.screenshot({ path: join(out, '1_walk.png') })
const mid = s.stops[Math.floor(s.stops.length / 2)]
await go(mid); await p.waitForTimeout(900); await p.screenshot({ path: join(out, '2_stop.png') })
const bubble = await p.evaluate(() => { const e = document.getElementById('juniBubble'); return { hidden: e.hidden, text: e.textContent.trim() } })
check('bubble shows at a stop', !bubble.hidden && bubble.text.length > 5, JSON.stringify(bubble.text.slice(0, 50)))
const hold = await p.evaluate(() => { let prev = -1, mono = true; for (let i = 0; i <= 2000; i++) { const v = Juni.distAt(i / 2000); if (v < prev - 1e-9) mono = false; prev = v } return { mono, start: Juni.distAt(0), end: Juni.distAt(1) } })
check('scroll hold is monotonic and spans the trail', hold.mono && hold.start === 0 && Math.abs(hold.end - s.total) < 1, `(end ${Math.round(hold.end)} of ${Math.round(s.total)} m)`)
const y0 = await p.evaluate(() => { current = target = 0.5 * TOTAL; tick(); return Juni.yaw })
await p.evaluate(t => { target = t; tick() }, 0.5 * s.total - 300); await p.waitForTimeout(3500)
check('turns round when scrolling back', await p.evaluate(y0 => Math.abs(Juni.yaw - y0) > 90, y0))
await p.screenshot({ path: join(out, '3_back.png') })
await p.getByRole('button', { name: 'Look right' }).click()
check('camera buttons move the view', await p.evaluate(() => Juni.yaw !== 0))
check('no console errors', errs.length === 0, errs.slice(0, 3).join(' | '))
await b.close()
console.log(`screenshots: ${out}`)
process.exit(fails.length ? 1 : 0)
