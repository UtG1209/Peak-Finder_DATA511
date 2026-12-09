// Hike twins (CLAUDE.md section 5): z-score length, gain, top elevation and the 12 monthly typical highs; up to 3 nearest hikes, one other park at least, one same park at most.
// Gates: difficulty at most one step apart, length and climb within 2x. Cutoff: a twin farther than TWIN_CUTOFF is not shown.
import type { Hike, HikeMonth } from '../data/schema'

export type TwinFactor = 'length' | 'gain' | 'top' | 'climate'
/** `why`: up to two factors whose gap is under WHY_SD (closest first); empty means "closest overall". */
export interface Twin { id: string; distance: number; why: TwinFactor[] }

/** Climate has 12 monthly z-scores; dividing each by sqrt(8) gives the year the weight of 1.5 scalar features, so climate is 1.5 of 4.5 = one third of the squared distance. */
const CLIMATE_SCALE = Math.sqrt(8)
const RANK = { easy: 0, moderate: 1, hard: 2 } as const
const DIFFICULTY_STEP = 0.5 // added to the squared distance when the difficulty differs by one step
const WHY_SD = 0.5
export const TWIN_CUTOFF = 2.0 // distance in sd; farther twins are dropped (see twins.test.ts for the real-data check)
const within2x = (a: number, b: number, floor: number) => { const x = Math.max(a, floor), y = Math.max(b, floor); return Math.max(x, y) <= 2 * Math.min(x, y) }

/** Mean of the monthly typical highs, or null when the hike has none. */
export const meanHigh = (rows: HikeMonth[] | undefined): number | null => { const k = highs(rows).filter((v): v is number => v != null); return k.length ? mean(k) : null }

type Vec = { length: number; gain: number; top: number; climate: number[] }

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const sd = (xs: number[]) => { const m = mean(xs); return Math.sqrt(mean(xs.map((x) => (x - m) ** 2))) || 1 }

/** Twelve monthly highs; a missing month takes the hike's own mean (all missing: null, scored as the average hike). */
const highs = (rows: HikeMonth[] | undefined): (number | null)[] => {
  const by = new Map((rows ?? []).map((r) => [r.month, r.tmax_p50]))
  const known = [...by.values()].filter((v): v is number => v != null)
  const fill = known.length ? mean(known) : null
  return Array.from({ length: 12 }, (_, i) => by.get(i + 1) ?? fill)
}

export function findTwins(hikeId: string, hikes: Hike[], months: Map<string, HikeMonth[]>, count = 3): Twin[] {
  const self = hikes.find((h) => h.id === hikeId)
  if (!self) return []
  const raw = hikes.map((h) => ({ h, t: highs(months.get(h.id)) }))
  const scalar = (get: (h: Hike) => number) => { const v = hikes.map(get); const m = mean(v), s = sd(v); return (h: Hike) => (get(h) - m) / s }
  const zs = { length: scalar((h) => h.length_mi), gain: scalar((h) => h.gain_ft), top: scalar((h) => h.max_elev_ft) }
  const zm = Array.from({ length: 12 }, (_, i) => {
    const v = raw.map((r) => r.t[i]).filter((x): x is number => x != null)
    return { m: v.length ? mean(v) : 0, s: v.length ? sd(v) : 1 }
  })
  const vec = new Map<string, Vec>(raw.map(({ h, t }) => [h.id, {
    length: zs.length(h), gain: zs.gain(h), top: zs.top(h),
    climate: t.map((x, i) => (x == null ? 0 : (x - zm[i].m) / zm[i].s / CLIMATE_SCALE)),
  }]))
  const a = vec.get(hikeId)!
  const hasClimate = (id: string) => highs(months.get(id)).some((x) => x != null)
  const scored = hikes.filter((h) => h.id !== hikeId).flatMap((h) => {
    const step = Math.abs(RANK[h.difficulty] - RANK[self.difficulty])
    if (step > 1 || !within2x(h.length_mi, self.length_mi, 0.5) || !within2x(h.gain_ft, self.gain_ft, 200)) return []
    const b = vec.get(h.id)!
    const d = { length: Math.abs(a.length - b.length), gain: Math.abs(a.gain - b.gain), top: Math.abs(a.top - b.top), climate: Math.sqrt(mean(a.climate.map((x, i) => (x - b.climate[i]) ** 2))) * CLIMATE_SCALE }
    const climate2 = a.climate.reduce((s, x, i) => s + (x - b.climate[i]) ** 2, 0)
    const distance = Math.sqrt(d.length ** 2 + d.gain ** 2 + d.top ** 2 + climate2 + step * DIFFICULTY_STEP)
    const known = hasClimate(hikeId) && hasClimate(h.id)
    const why = (Object.keys(d) as TwinFactor[]).filter((f) => d[f] < WHY_SD && (f !== 'climate' || known)).sort((x, y) => d[x] - d[y]).slice(0, 2)
    return [{ h, twin: { id: h.id, distance, why } satisfies Twin }]
  }).filter((s) => s.twin.distance <= TWIN_CUTOFF).sort((x, y) => x.twin.distance - y.twin.distance || x.h.id.localeCompare(y.h.id))
  // at most one from the same park; with 2 or more cards that leaves at least one from another park
  const out: typeof scored = []
  for (const s of scored) {
    if (out.length >= count) break
    if (s.h.park_code === self.park_code && out.some((o) => o.h.park_code === self.park_code)) continue
    out.push(s)
  }
  return out.map((s) => s.twin)
}
