import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { HikeMonthSchema, type HikeMonth } from '../data/schema'
import { bestQuarter, computeMatch, NO_LIMITS } from './match'

// Real shipped data: a closed month must never make a quarter "best" while an open quarter exists.
const rows: HikeMonth[] = HikeMonthSchema.array().parse(JSON.parse(readFileSync(resolve(__dirname, '../../public/data/hike_month.json'), 'utf8')))
const ids = [...new Set(rows.map((r) => r.hike_id))]
const quarterOf = (id: string, q: number) => rows.filter((r) => r.hike_id === id && Math.ceil(r.month / 3) === q).sort((a, b) => a.month - b.month)

const LIMIT_SETS = [
  NO_LIMITS,
  { ...NO_LIMITS, temp: [40, 70] as [number, number] },
  { ...NO_LIMITS, temp: [60, 85] as [number, number], smoky: [0, 3] as [number, number] },
  { ...NO_LIMITS, wet: [0, 2] as [number, number] },
]

describe('best quarter on the real data', () => {
  it('knows which hikes have closed months', () => expect(ids.filter((id) => rows.some((r) => r.hike_id === id && r.closed)).length).toBeGreaterThan(0))
  for (const id of ids) {
    it(`${id}: the best quarter has no closed month when an open quarter exists`, () => {
      const months = [1, 2, 3, 4].map((q) => quarterOf(id, q))
      const closed = months.map((m) => m.filter((x) => x.closed).length)
      for (const limits of LIMIT_SETS) {
        const matches = months.map((m) => computeMatch(m, null, limits).match)
        const best = bestQuarter(matches, undefined, closed)
        if (closed.some((n) => n === 0)) expect(closed[best], `${id} best Q${best + 1}`).toBe(0)
        else expect(closed[best]).toBe(Math.min(...closed))
      }
    })
  }
})
