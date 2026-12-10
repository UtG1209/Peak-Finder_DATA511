// Rebuilds the entry flow's data snapshots (app/public/flow/{random,landing,choice}/data.js) from app/public/data.
//   node scripts/make-flow-data.mjs          write the three files (npm run flow:data)
//   node scripts/make-flow-data.mjs --check  fail when their hike ids differ from hikes.json (part of npm run check)
// The lower-48 outline (us, map) is static geometry: it is carried over from the current random/data.js.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pub = join(root, 'app/public')
const DATA = join(pub, 'data')
const FLOW = join(pub, 'flow')
const read = (p) => JSON.parse(readFileSync(join(DATA, p), 'utf8'))
const YEARS = '2015 to 2024, 2020 left out'
const CITIES = ['SEA', 'SFO', 'LAX', 'PHX', 'DEN', 'DFW', 'ORD', 'ATL', 'NYC', 'DCA']
const LANDING_PICKS = ['delicate-arch', 'half-dome', 'glacier-highline', 'angels-landing', 'skyline-trail', 'bright-angel-trail']
const HALF_DOME = 'half-dome'

export function loadFlow(file) {
  const w = {}
  vm.runInNewContext(readFileSync(join(FLOW, file), 'utf8'), { window: w })
  return w.PF_DATA ?? w.PF_CHOICE
}

/** Every id list in the three snapshots, by name: each must equal hikes.json's ids (landing picks: a subset). */
export function flowIds() {
  const random = loadFlow('random/data.js'), landing = loadFlow('landing/data.js'), choice = loadFlow('choice/data.js')
  return {
    'random priority': random.priority,
    'random hikes': random.hikes.map((h) => h.id),
    'landing all': landing.all.map((h) => h.id),
    'choice hikes': choice.hikes.map((h) => h.id),
    landingPicks: landing.hikes.map((h) => h.id),
    landingCount: landing.count,
  }
}

export function checkIds(hikeIds = read('hikes.json').map((h) => h.id)) {
  const ids = flowIds()
  const problems = []
  const want = JSON.stringify(hikeIds)
  for (const name of ['random priority', 'random hikes', 'landing all', 'choice hikes']) {
    if (JSON.stringify(ids[name]) !== want) problems.push(`${name} has ${ids[name].length} ids, not the ${hikeIds.length} of hikes.json in order`)
  }
  if (ids.landingCount !== hikeIds.length) problems.push(`landing count is ${ids.landingCount}, not ${hikeIds.length}`)
  const stray = ids.landingPicks.filter((id) => !hikeIds.includes(id))
  if (stray.length) problems.push(`landing hikes not in hikes.json: ${stray.join(', ')}`)
  return problems
}

/** Literal "NN hikes" / "NN parks" counts in flow source files that differ from hikes.json (data.js files are generated, skipped). */
export function checkCounts(hikeCount, parkCount, files = flowTextFiles()) {
  const problems = []
  for (const [name, text] of files) {
    for (const m of text.matchAll(/\b(\d+)\s+(?:national\s+|nat\.\s+)?(hikes|parks)\b/gi)) {
      const want = m[2].toLowerCase() === 'hikes' ? hikeCount : parkCount
      if (Number(m[1]) !== want) problems.push(`${name} says "${m[0]}", hikes.json has ${want}`)
    }
  }
  return problems
}

function flowTextFiles(dir = FLOW) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name)
    if (e.isDirectory()) return flowTextFiles(p)
    return /\.(js|html)$/.test(e.name) && e.name !== 'data.js' ? [[p.slice(FLOW.length + 1), readFileSync(p, 'utf8')]] : []
  })
}

const r1 = (n) => Math.round(n * 10) / 10
const r2 = (n) => Math.round(n * 100) / 100
const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length
const sum = (xs) => xs.reduce((s, x) => s + x, 0)
const band = (level) => (level < 0.4 ? 'quiet' : level < 0.7 ? 'moderate' : 'busy') // nps_visits.py QUIET_BELOW, MODERATE_BELOW
const shortPark = (name) => name.replace(/National Parks$/, 'NPs').replace(/National Park$/, 'NP')

/** Quarter q (1-4) summary: mean of monthly typical highs, crowd band of the mean level, summed smoky and wet days. */
function quarter(months, q) {
  const ms = months.slice((q - 1) * 3, q * 3)
  return { high: mean(ms.map((m) => m.tmax_p50)), crowd: band(mean(ms.map((m) => m.crowd_level))), smoky: r1(sum(ms.map((m) => m.smoky_days ?? 0))), wet: r1(sum(ms.map((m) => m.wet_days ?? 0))) }
}

const header = (lines) => `/* ${lines.join('\n   ')} */\n`

export async function build() {
  const { tripCost } = await import(join(root, 'app/src/models/cost.ts'))
  const hikes = read('hikes.json'), months = read('hike_month.json'), travel = read('travel.json'), cost = read('cost.json')
  const monthsOf = (id) => months.filter((m) => m.hike_id === id).sort((a, b) => a.month - b.month)
  const travelOf = (id, city) => travel.find((t) => t.hike_id === id && t.city === city)
  const costOf = (id, city, q) => cost.find((c) => c.hike_id === id && c.city === city && c.quarter === q)
  const profile = (id) => read(`profiles/${id}.json`)
  const credit = (h) => ({ author: h.photo.author, lic: h.photo.license, licUrl: h.photo.license_url, page: h.photo.page })
  const old = loadFlow('random/data.js')

  const random = {
    years: YEARS,
    priority: hikes.map((h) => h.id),
    hikes: hikes.map((h) => {
      const p = profile(h.id)
      const step = Math.max(1, Math.floor(p.points.length / 50))
      const pts = [...p.points.filter((_, i) => i % step === 0), p.points.at(-1)]
      return {
        id: h.id, name: h.name, park: h.park_name, state: h.state, diff: h.difficulty, len: h.length_mi, lt: h.length_type,
        gain: h.gain_ft, top: h.max_elev_ft, lat: h.trailhead.lat, lon: h.trailhead.lon, photo: `photos/${h.id}.jpg`, ...credit(h),
        featured: h.featured, station: h.station?.name ?? null, stationKm: h.station?.dist_km ?? null, county: h.aqi_county?.name ?? null,
        m: monthsOf(h.id).map((m) => [m.tmax_p25, m.tmax_p50, m.tmax_p75, m.crowd_level, m.smoky_days, m.wet_days, m.snow_days, m.heat_days, m.daylight_hr, m.sunrise, m.sunset, m.closed ? 1 : 0, m.missing]),
        travel: Object.fromEntries(CITIES.map((c) => { const t = travelOf(h.id, c); return [c, [t.drive_hr, t.fly_drive_hr, t.default_mode, t.airport]] })),
        cost: Object.fromEntries(CITIES.map((c) => [c, [1, 2, 3, 4].map((q) => { const r = costOf(h.id, c, q); return [r.fare_one_way, r.car_per_day, r.drive_mi, r.gas_per_gal, r.mpg, r.lodging_per_night, r.meals_per_day, r.entry_fee_vehicle, r.permit_fee] })])),
        prof: pts.map(([d, e]) => [r2((d * p.scale) / 1609.344), Math.round(e * 3.28084)]),
      }
    }),
    us: old.us,
    map: old.map,
  }

  const dome = profile(HALF_DOME).points
  const every = (n) => [...dome.filter((_, i) => i % n === 0), dome.at(-1)].map(([d, e]) => [Math.round(d), Math.round(e)])
  const landing = {
    hikes: LANDING_PICKS.map((id) => {
      const h = hikes.find((x) => x.id === id)
      const t = travelOf(id, 'SEA')
      return {
        id, name: h.name, park: h.park_name, state: h.state, diff: h.difficulty, len: h.length_mi, gain: h.gain_ft, top: h.max_elev_ft,
        mode: t.default_mode, hours: t.default_mode === 'fly' ? t.fly_drive_hr : t.drive_hr, photo: `../../photos/${id}.jpg`,
        author: h.photo.author, license: h.photo.license, license_url: h.photo.license_url, page: h.photo.page,
        q: [1, 2, 3, 4].map((q) => {
          const s = quarter(monthsOf(id), q)
          const total = tripCost(costOf(id, 'SEA', q), { travellers: 1, nights: 2, mode: t.default_mode }).total
          return { q, high: Math.round(s.high), crowd: s.crowd, smoky: s.smoky, wet: s.wet, cost: Math.round(total / 10) * 10 }
        }),
      }
    }),
    all: hikes.map((h) => ({ id: h.id, name: h.name, park: h.park_name, state: h.state, diff: h.difficulty, photo: `../../photos/${h.id}.jpg`, author: h.photo.author, license: h.photo.license, license_url: h.photo.license_url, page: h.photo.page })),
    hist_q1: (() => {
      const q1 = hikes.map((h) => quarter(monthsOf(h.id), 1))
      return { temp: q1.map((s) => r1(s.high)), smoky: q1.map((s) => s.smoky), wet: q1.map((s) => s.wet) }
    })(),
    count: hikes.length,
    parks: new Set(hikes.map((h) => h.park_code)).size,
    profile: { name: 'Half Dome', points: every(14), nps_len: profile(HALF_DOME).nps_length_m, scale: profile(HALF_DOME).scale },
  }

  const choice = {
    years: YEARS,
    hikes: hikes.map((h) => ({
      id: h.id, name: h.name, park: shortPark(h.park_name), state: h.state, diff: h.difficulty, lat: h.trailhead.lat, lon: h.trailhead.lon,
      photo: `../../photos/${h.id}.jpg`, ...credit(h),
      q: [1, 2, 3, 4].map((q) => { const s = quarter(monthsOf(h.id), q); return [Math.round(s.high), s.crowd, s.smoky, s.wet] }),
    })),
    us: old.us,
    map: old.map,
    profile: { name: 'Half Dome', points: every(28) },
  }

  const gen = 'Generated by scripts/make-flow-data.mjs (npm run flow:data) from app/public/data. Do not hand-edit.'
  const typical = 'Quarter values: mean of monthly typical highs, crowd band of the mean crowd level, sums of day counts (past years 2015-2024, 2020 left out).'
  return {
    'random/data.js': header([gen, 'Cost and travel for every hike and city. Profiles: about 50 points each, miles along (scaled to NPS) and feet.']) + `window.PF_DATA = ${JSON.stringify(random)};\n`,
    'landing/data.js': header([gen, typical, 'Cost: home Seattle, 1 traveller, 2 nights, default mode, the cost.ts formula incl. 15% buffer, rounded to $10.']) + `window.PF_DATA = ${JSON.stringify(landing, null, 1)};\n`,
    'choice/data.js': header([gen, typical, 'q per hike = [Q1..Q4] of [typical high F, crowd band, smoky days, wet days]. us + map: the lower-48 outline in a 300 x 186 box. profile: Half Dome, [metres along, metres up].']) + `window.PF_CHOICE = ${JSON.stringify(choice)};\n`,
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) {
    const hk = read('hikes.json')
    const problems = [...checkIds(), ...checkCounts(hk.length, new Set(hk.map((h) => h.park_code)).size)]
    if (problems.length) {
      console.error(`Flow data is out of step with hikes.json (run npm run flow:data):\n  ${problems.join('\n  ')}`)
      process.exit(1)
    }
    console.log('Flow data hike ids match hikes.json')
  } else {
    for (const [file, text] of Object.entries(await build())) writeFileSync(join(FLOW, file), text)
    console.log(`Wrote flow data for ${checkIds().length ? 'MISMATCHED' : 'all'} hikes: random, landing, choice`)
  }
}
