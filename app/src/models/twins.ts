// Hike twins (CLAUDE.md section 5): the shape of the hike leads (z-scored length and gain, route type, high point); typical temperature is ONE
// light feature (its 12 monthly highs are folded into a single distance), so it cannot decide the match. The 3 nearest hikes, at least one from another park.
// Difficulty is left out on purpose: it is computed from length and gain (pipeline/hikes.py), so it would count them twice.
import type { Hike, HikeMonth } from '../data/schema'

export type TwinFactor = 'length' | 'gain' | 'top' | 'climate'
export interface Twin { id: string; distance: number; /** the two factors where this twin is closest, best first */ why: [TwinFactor, TwinFactor] }

type Vec = { length: number; gain: number; top: number; climate: number[] }

/** Round-trip miles, so a stored one-way length counts twice (same rule as the difficulty formula in pipeline/hikes.py). */
export const roundTripMi = (h: Hike) => (h.length_type === 'one-way' ? h.length_mi * 2 : h.length_mi)

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const sd = (xs: number[]) => { const m = mean(xs); return Math.sqrt(mean(xs.map((x) => (x - m) ** 2))) || 1 }

/** Twelve monthly highs; a missing month takes the hike's own mean (all missing: null, scored as the average hike). */
const highs = (rows: HikeMonth[] | undefined): (number | null)[] => {
  const by = new Map((rows ?? []).map((r) => [r.month, r.tmax_p50]))
  const known = [...by.values()].filter((v): v is number => v != null)
  const fill = known.length ? mean(known) : null
  return Array.from({ length: 12 }, (_, i) => by.get(i + 1) ?? fill)
}

/** How much each feature counts in the distance. Temperature is one feature at half weight (it used to be 12 of 15 dimensions). */
const WEIGHT = { length: 1, gain: 1, top: 0.5, route: 0.5, climate: 0.5 } as const

export function findTwins(hikeId: string, hikes: Hike[], months: Map<string, HikeMonth[]>, count = 3): Twin[] {
  const self = hikes.find((h) => h.id === hikeId)
  if (!self) return []
  const raw = hikes.map((h) => ({ h, t: highs(months.get(h.id)) }))
  const scalar = (get: (h: Hike) => number) => { const v = hikes.map(get); const m = mean(v), s = sd(v); return (h: Hike) => (get(h) - m) / s }
  const zs = { length: scalar(roundTripMi), gain: scalar((h) => h.gain_ft), top: scalar((h) => h.max_elev_ft) }
  const zm = Array.from({ length: 12 }, (_, i) => {
    const v = raw.map((r) => r.t[i]).filter((x): x is number => x != null)
    return { m: v.length ? mean(v) : 0, s: v.length ? sd(v) : 1 }
  })
  const vec = new Map<string, Vec>(raw.map(({ h, t }) => [h.id, {
    length: zs.length(h), gain: zs.gain(h), top: zs.top(h),
    climate: t.map((x, i) => (x == null ? 0 : (x - zm[i].m) / zm[i].s)),
  }]))
  const a = vec.get(hikeId)!
  const scored = hikes.filter((h) => h.id !== hikeId).map((h) => {
    const b = vec.get(h.id)!
    const d = {
      length: Math.abs(a.length - b.length), gain: Math.abs(a.gain - b.gain), top: Math.abs(a.top - b.top),
      climate: Math.sqrt(mean(a.climate.map((x, i) => (x - b.climate[i]) ** 2))), // one number for all twelve months
    }
    const w = { length: d.length * WEIGHT.length, gain: d.gain * WEIGHT.gain, top: d.top * WEIGHT.top, climate: d.climate * WEIGHT.climate }
    const route = self.route_type === h.route_type ? 0 : WEIGHT.route
    const distance = Math.sqrt(w.length ** 2 + w.gain ** 2 + w.top ** 2 + w.climate ** 2 + route ** 2)
    const why = (Object.keys(w) as TwinFactor[]).filter((f) => f !== 'climate').sort((x, y) => w[x] - w[y]).slice(0, 2) as [TwinFactor, TwinFactor]
    return { h, twin: { id: h.id, distance, why } satisfies Twin }
  }).sort((x, y) => x.twin.distance - y.twin.distance || x.h.id.localeCompare(y.h.id))
  const top = scored.slice(0, count)
  if (!top.some((s) => s.h.park_code !== self.park_code)) {
    const other = scored.find((s) => s.h.park_code !== self.park_code)
    if (other && top.length) top[top.length - 1] = other
  }
  return top.map((s) => s.twin)
}
