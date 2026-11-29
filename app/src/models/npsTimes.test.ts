import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ProfileSchema } from '../data/schema'
import { finishTime, STOP_MINUTES, timeline } from './checkpoints'

/**
 * Validation of the Tobler time model against the time estimates NPS publishes (lane 4, CLAUDE.md section 5).
 * Real profiles from `public/data/profiles/`. NPS gives round-trip times as a number or a range, in hours.
 * `loop` hikes are walked once (roundTrip = false), as the hike page does.
 */
const NPS_TIMES = [
  { id: 'angels-landing', roundTrip: true, lo: 4, hi: 4, source: 'NPS Angels Landing: "Most hikers take around 4 hours"' },
  { id: 'navajo-loop-queens-garden', roundTrip: false, lo: 2, hi: 3, source: 'NPS Navajo Loop and Queen\'s Garden: "Approximate Time: 2-3 hours"' },
  { id: 'skyline-trail', roundTrip: false, lo: 4.5, hi: 4.5, source: 'NPS Skyline Trail: "Hiking time, round trip: 4.5 hours"' },
  { id: 'cadillac-north-ridge', roundTrip: true, lo: 2.5, hi: 4, source: 'NPS Cadillac North Ridge: "an average pace takes 2.5 to 4 hours"' },
  { id: 'longs-peak', roundTrip: true, lo: 10, hi: 15, source: 'NPS Longs Peak FAQ: "round trip averages 10 to 15 hours"' },
]

const load = (id: string) =>
  ProfileSchema.parse(JSON.parse(readFileSync(join(__dirname, '../../public/data/profiles', `${id}.json`), 'utf8')))

describe('hike times vs NPS estimates (5 hikes)', () => {
  const rows = NPS_TIMES.map((n) => {
    const hours = finishTime(timeline(load(n.id), 0, n.roundTrip)) / 60
    return { ...n, hours, ratio: hours / ((n.lo + n.hi) / 2) }
  })
  it('prints the comparison', () => {
    console.table(rows.map((r) => ({ id: r.id, model_h: +r.hours.toFixed(2), nps: `${r.lo}-${r.hi}`, ratio_to_mid: +r.ratio.toFixed(2) })))
    expect(rows).toHaveLength(5)
  })
  // Measured 2026-11-28: the model is 0.57 to 1.14 of the NPS midpoint (faster on 4 of 5; Angels Landing is the exception).
  // No global correction is applied (it would push Angels Landing to about 6 h against NPS 4 h). This guards the band so a model change shows up.
  it.each(rows)('$id: model total stays within 0.5 to 1.25 of the NPS midpoint', (r) => {
    expect(r.ratio).toBeGreaterThanOrEqual(0.5)
    expect(r.ratio).toBeLessThanOrEqual(1.25)
  })
  it('stops are included in the totals (10 min each, as on the hike page)', () => expect(STOP_MINUTES).toBe(10))
})
