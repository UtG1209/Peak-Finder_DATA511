// All Explore state lives in the URL (CLAUDE.md section 2):
//   ?from=SEA&q=3&temp=55-80&crowd=2&smoke=0-3&rain=2-10&travel=1-8&budget=1000-2500&people=2&nights=3&diff=easy,moderate&units=metric&tempunit=c&go=1&pick=<id>&view=3d
// A missing parameter means "Any" / wide open, so the map is never empty on arrival.
// Older links wrote a single number (smoke=3): it still reads as "up to 3".
import type { Quarter } from '../data/schema'
import type { Difficulty } from './difficulty'
import { CITIES } from './cities'
import { defaultQuarter } from './quarters'
import type { CrowdLimit, Limits } from '../models/match'
import type { Units } from './units'

export type { Difficulty }
/** [lowest, highest] a slider allows, both inclusive. */
export type Band = [number, number]
export const DIFFICULTIES: Difficulty[] = ['easy', 'moderate', 'hard']

export interface FilterState {
  from: string | null // home city code, or null for "Skip"
  q: Quarter
  temp: [number, number] | null // °F band
  crowd: CrowdLimit // 0 Quiet, 1 Moderate, 2 Busy, null Any
  smoke: Band | null // smoky days in the quarter
  rain: Band | null // wet days in the quarter
  travel: Band | null // hours door to trailhead
  budget: Band | null // typical trip cost in dollars for `people` travellers and `nights` nights; needs a home city
  /** Party size and nights behind the budget (URL `people`, `nights`; written only when not the default 1 and 1). */
  people: number
  nights: number
  diff: Difficulty[] // empty = all
  /** `units=metric` switches the words on screen to °C, km and m. The limits themselves stay in °F inside the model. */
  units: Units
  /** Optional Hike temperature display override; null follows `units`. */
  tempUnits: Units | null
  /** The user pressed "Show hikes": until then the map is blurred and the guide asks what to do next. */
  go: boolean
  /** The hike whose photo tile is open on the map (clicked, not yet opened). Lives in the URL so Back from the hike page returns to the same tile. */
  pick: string | null
  /** '3d' shows the opt-in Three.js view instead of the 2D map. Written to the URL only when 3D (`view=3d`). */
  view: '2d' | '3d'
}

/** Slider ranges shown in the UI (also the "wide open" ends). */
export const RANGES = {
  temp: [0, 110] as const,
  smoke: [0, 30] as const,
  rain: [0, 30] as const,
  travel: [0, 24] as const,
  budget: [500, 6000] as const,
}

export const defaultFilters = (today = new Date()): FilterState => ({
  from: null,
  q: defaultQuarter(today),
  temp: null,
  crowd: null,
  smoke: null,
  rain: null,
  travel: null,
  budget: null,
  people: 1,
  nights: 1,
  diff: [],
  units: 'us',
  tempUnits: null,
  go: false,
  pick: null,
  view: '2d',
})

const int = (v: string | null): number | null => {
  if (v === null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

function parseBand(raw: string | null, lowest: number): Band | null {
  if (raw === null || raw === '') return null
  const m = raw.match(/^(-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)$/)
  if (m) {
    const lo = Number(m[1])
    const hi = Number(m[2])
    return lo <= hi ? [lo, hi] : null
  }
  const hi = int(raw)
  return hi === null ? null : [lowest, hi]
}

export function parseFilters(params: URLSearchParams, today = new Date()): FilterState {
  const base = defaultFilters(today)
  const from = params.get('from')
  const q = int(params.get('q'))
  const tempRaw = params.get('temp')
  const tm = tempRaw?.match(/^(-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)$/)
  const temp: [number, number] | null = tm ? [Number(tm[1]), Number(tm[2])] : null
  const crowd = int(params.get('crowd'))
  const tempunit = params.get('tempunit')
  const diff = (params.get('diff') ?? '').split(',').filter((d): d is Difficulty => (DIFFICULTIES as string[]).includes(d))
  return {
    from: from && CITIES.some((c) => c.code === from) ? from : null,
    q: q && q >= 1 && q <= 4 ? (q as Quarter) : base.q,
    temp: temp && temp[0] <= temp[1] ? temp : null,
    crowd: crowd === 0 || crowd === 1 || crowd === 2 ? crowd : null,
    smoke: parseBand(params.get('smoke'), RANGES.smoke[0]),
    rain: parseBand(params.get('rain'), RANGES.rain[0]),
    travel: parseBand(params.get('travel'), RANGES.travel[0]),
    budget: parseBand(params.get('budget'), 0), // an old single-number link means "up to", from $0: the slider's low end follows the trip size
    people: (() => { const n = int(params.get('people')); return n !== null && n >= 1 && n <= 8 ? n : 1 })(),
    nights: (() => { const n = int(params.get('nights')); return n !== null && n >= 1 && n <= 14 ? n : 1 })(),
    diff,
    units: params.get('units') === 'metric' ? 'metric' : 'us',
    tempUnits: tempunit === 'c' ? 'metric' : tempunit === 'f' ? 'us' : null,
    go: params.get('go') === '1',
    pick: /^[a-z0-9-]{1,60}$/.test(params.get('pick') ?? '') ? params.get('pick') : null,
    view: params.get('view') === '3d' ? '3d' : '2d',
  }
}

/** Only non-default values are written, so a fresh URL stays short. The quarter is always written (it is the main control). */
export function serializeFilters(f: FilterState): URLSearchParams {
  const p = new URLSearchParams()
  if (f.from) p.set('from', f.from)
  p.set('q', String(f.q))
  if (f.temp) p.set('temp', `${f.temp[0]}-${f.temp[1]}`)
  if (f.crowd !== null) p.set('crowd', String(f.crowd))
  if (f.smoke !== null) p.set('smoke', f.smoke.join('-'))
  if (f.rain !== null) p.set('rain', f.rain.join('-'))
  if (f.travel !== null) p.set('travel', f.travel.join('-'))
  if (f.budget !== null) p.set('budget', f.budget.join('-'))
  if (f.people !== 1) p.set('people', String(f.people))
  if (f.nights !== 1) p.set('nights', String(f.nights))
  if (f.diff.length) p.set('diff', f.diff.join(','))
  if (f.units === 'metric') p.set('units', 'metric')
  if (f.tempUnits !== null) p.set('tempunit', f.tempUnits === 'metric' ? 'c' : 'f')
  if (f.go) p.set('go', '1')
  if (f.pick) p.set('pick', f.pick)
  if (f.view === '3d') p.set('view', '3d')
  return p
}

/** A slider's band, or null ("Any") when both handles sit at the ends. */
export function bandOrAny(lo: number, hi: number, range: readonly [number, number]): Band | null {
  return lo <= range[0] && hi >= range[1] ? null : [lo, hi]
}

/** Words for a band slider's value: "Any", "up to 3", "2 or more" or "2–5". */
export function bandText(band: Band | null, range: readonly [number, number], fmt: (x: number) => string = String): string {
  if (band === null) return 'Any'
  const [lo, hi] = band
  if (lo <= range[0]) return `up to ${fmt(hi)}`
  if (hi >= range[1]) return `${fmt(lo)} or more`
  return `${fmt(lo)}–${fmt(hi)}`
}

/** URL filters -> model limits. Travel only counts when a home city is chosen. */
export const tripOf = (f: FilterState) => ({ travellers: f.people, nights: f.nights })

export const toLimits = (f: FilterState): Limits => ({
  temp: f.temp,
  crowd: f.crowd,
  smoky: f.smoke,
  wet: f.rain,
  travelHr: f.from ? f.travel : null,
  budget: f.from ? f.budget : null,
})
