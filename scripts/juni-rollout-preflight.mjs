#!/usr/bin/env node
// Static facts and warnings for rolling Juni out to a walk page. No browser, no server. Run from any folder.
//   node scripts/juni-rollout-preflight.mjs <walk_id> [<walk_id> ...]   or   --all
// Prints one table row per walk, then WARNINGS. Exit 1 only on blocking problems (page missing or unreadable, no
// PROFILE/TOTAL, kit lines that the patch cannot hook). Warnings are for a human to review, not to block.
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const walksDir = join(root, 'walks')
const DWELL_M = 160, NEAR_M = 45, END_SNAP = 0.05, HOLD = DWELL_M   // keep in step with walks/_shared/juni/juni.js
const args = process.argv.slice(2)
const ids = args.includes('--all') ? Object.keys(JSON.parse(readFileSync(join(walksDir, 'manifest.json'), 'utf8')).walks) : args.filter(a => !a.startsWith('--'))
if (!ids.length) { console.error('usage: juni-rollout-preflight.mjs <walk_id>... | --all'); process.exit(2) }

const HOOK_LINES = ['H * (+s.dataset.at)) + \'px\'', 'target = progress() * TOTAL;', 'const want = headingAt(current), dBear', 'map.jumpTo({ center: p, bearing: bear, pitch: PITCH, zoom: ZOOM });']
const HOOKED = ['Juni.cardAt', 'Juni.distAt', 'Juni.yaw', 'Juni.pitch(PITCH)']
const km = d => d / 1000
function hav(a, b) {
  const r = Math.PI / 180, dl = (b[1] - a[1]) * r, dn = (b[0] - a[0]) * r
  const h = Math.sin(dl / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dn / 2) ** 2
  return 2 * 6371008.8 * Math.asin(Math.sqrt(h))
}

function inspect(id) {
  const r = { id, block: [], warn: [] }
  const f = join(walksDir, id, 'index.html')
  if (!existsSync(f)) { r.block.push('page missing'); return r }
  const html = readFileSync(f, 'utf8')
  const prof = html.match(/const PROFILE = (\[.*\]);/)
  if (!prof) { r.block.push('no PROFILE line'); return r }
  let P
  try { P = JSON.parse(prof[1]) } catch { r.block.push('PROFILE not JSON'); return r }
  r.total = P[P.length - 1][2]
  if (!(r.total > 0)) { r.block.push('TOTAL is not positive'); return r }
  r.loop = hav(P[0], P[P.length - 1]) < Math.max(100, 0.03 * r.total)
  r.startEnd = Math.round(hav(P[0], P[P.length - 1]))
  r.stops = [...html.matchAll(/class="step"[^>]*data-at="([0-9.eE+-]+)"/g)].map(m => +m[1] * r.total).filter(Number.isFinite).sort((a, b) => a - b)
  const zp = html.match(/const PITCH = ([0-9.]+), ZOOM = ([0-9.]+)/)
  r.pitch = zp ? +zp[1] : NaN; r.zoom = zp ? +zp[2] : NaN
  const th = html.match(/#track \{[^}]*?height: ([0-9.]+)vh/)
  r.trackVh = th ? +th[1] : NaN
  r.hooks = HOOK_LINES.map((l, i) => html.includes(l) ? 'plain' : html.includes(HOOKED[i]) ? 'hooked' : 'missing')
  r.patched = html.includes('<!-- walk juni -->')
  if (r.hooks.includes('missing')) r.block.push('kit hook line differs: ' + HOOK_LINES.filter((_, i) => r.hooks[i] === 'missing').join(' | '))
  const n = r.stops.length
  const end = n && r.stops[n - 1] >= r.total * (1 - END_SNAP)
  r.holds = (n - (end ? 1 : 0)) * HOLD
  r.holdShare = r.holds / (r.total + r.holds)
  r.gaps = r.stops.slice(1).map((d, i) => d - r.stops[i])
  r.minGap = r.gaps.length ? Math.min(...r.gaps) : NaN
  r.toEnd = n ? r.total - r.stops[n - 1] : NaN
  r.endStop = !!end
  // seasons: a map for each of the four, and every card carrying season text
  const sea = html.match(/const SEASONS = (\{.*\});/)
  let seasons = []
  if (sea) { try { seasons = Object.keys(JSON.parse(sea[1]).map || {}) } catch { /* ignore */ } }
  r.seasons = seasons.length
  const cards = [...html.matchAll(/<section class="step"[^>]*>/g)].length, withData = [...html.matchAll(/<section class="step"[^>]*data-seasons=/g)].length
  if (!sea || seasons.length < 4) r.warn.push(`season data: ${seasons.length} of 4 season maps`)
  if (withData < cards) r.warn.push(`season data missing on ${cards - withData} of ${cards} cards`)
  if (n === 0) r.warn.push('zero stops: no bubbles, no holds (Juni only walks)')
  if (n === 1) r.warn.push('one stop only')
  if (n && r.minGap < 2 * HOLD) r.warn.push(`stops ${Math.round(r.minGap)} m apart, closer than 2x hold (${2 * HOLD} m): bubbles will chain`)
  if (n && r.minGap < 2 * NEAR_M) r.warn.push(`stops closer than 2x the ${NEAR_M} m radius: the nearer one wins`)
  if (n && !end && r.toEnd > 0.15 * r.total) r.warn.push(`last stop ${Math.round(r.toEnd)} m before the end (${Math.round(100 * r.toEnd / r.total)}%): treated as a normal stop, the trail runs on after it`)
  if (end && r.toEnd > 60) r.warn.push(`last stop ${Math.round(r.toEnd)} m before the end: juni.js moves it to the end (check the summit card still fits the spot)`)
  if (r.holdShare > 0.4) r.warn.push(`holds are ${Math.round(100 * r.holdShare)}% of the scroll (${r.holds} m of ${Math.round(r.total + r.holds)} m): short trail or many stops, check the feel`)
  if (r.total < 1500) r.warn.push(`short trail (${Math.round(r.total)} m): check Juni size and zoom ${r.zoom}`)
  if (r.total > 15000) r.warn.push(`long trail (${km(r.total).toFixed(1)} km): check zoom ${r.zoom}`)
  if (r.loop) r.warn.push(`loop (start and end ${r.startEnd} m apart): stops use distance along the trail, so the end stop waits for the end of the scroll; check the arrival at the trailhead`)
  if (!(r.pitch >= 45 && r.pitch <= 60) || !(r.zoom >= 15 && r.zoom <= 16)) r.warn.push(`unusual camera PITCH ${r.pitch} / ZOOM ${r.zoom} (walks use 50 to 55 / 15.2 to 16; Juni size and tilt lag depend on it)`)
  if (!r.patched) r.warn.push('not patched yet')
  return r
}

const rows = ids.map(inspect)
const pad = (v, n) => String(v).padEnd(n), num = (v, n) => String(v).padStart(n)
console.log(pad('walk', 27) + num('km', 6) + num('stops', 6) + num('minGap', 8) + num('toEnd', 7) + ' loop ' + num('hold%', 6) + num('track', 8) + '  pitch/zoom  state')
for (const r of rows) {
  if (r.block.length) { console.log(pad(r.id, 27) + '  BLOCKED: ' + r.block.join('; ')); continue }
  console.log(pad(r.id, 27) + num(km(r.total).toFixed(1), 6) + num(r.stops.length, 6) + num(Number.isNaN(r.minGap) ? '-' : Math.round(r.minGap), 8) +
    num(Number.isNaN(r.toEnd) ? '-' : Math.round(r.toEnd), 7) + pad(r.loop ? '  yes' : '  no', 6) + num(Math.round(r.holdShare * 100), 6) +
    num(r.trackVh + 'vh', 8) + '  ' + pad(r.pitch + '/' + r.zoom, 11) + ' ' + (r.patched ? 'patched' : r.hooks.includes('hooked') ? 'part-hooked' : 'unpatched'))
}
const blocked = rows.filter(r => r.block.length), warned = rows.filter(r => !r.block.length && r.warn.filter(w => w !== 'not patched yet').length)
console.log('\nWARNINGS')
for (const r of rows) for (const w of [...r.block.map(b => 'BLOCKING ' + b), ...r.warn.filter(w => w !== 'not patched yet')]) console.log(`  ${r.id}: ${w}`)
console.log(`\n${rows.length} walks, ${blocked.length} blocked, ${warned.length} with warnings`)
process.exit(blocked.length ? 1 : 0)
