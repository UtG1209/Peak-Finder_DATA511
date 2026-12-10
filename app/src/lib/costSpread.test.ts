import { describe, expect, it } from 'vitest'
import { costSeaAngelsQ3 } from '../test/fixtures'
import { modeSpreads, partSpreads, spreadAnswer, spreadOf } from './costSpread'
import { tripCost } from '../models/cost'

describe('spreadOf', () => {
  it('average, population variance and standard deviation', () => {
    const s = spreadOf([2, 4, 4, 4, 5, 5, 7, 9])!
    expect(s.avg).toBe(5)
    expect(s.variance).toBe(4)
    expect(s.sd).toBe(2)
    expect([s.min, s.max]).toEqual([2, 9])
    expect(s.cv).toBeCloseTo(0.4)
  })
  it('identical quarters have no variance', () => {
    const s = spreadOf([100, 100, 100, 100])!
    expect(s.variance).toBe(0)
    expect(s.cv).toBe(0)
  })
  it('nothing in, nothing out', () => expect(spreadOf([])).toBeNull())
})

describe('partSpreads and modeSpreads', () => {
  const trip = { travellers: 2, nights: 3 }
  const q = (fare: number) => ({ ...costSeaAngelsQ3, fare_one_way: fare })
  const costs = [100, 120, 140, 160].map((f) => tripCost(q(f), { ...trip, mode: 'fly' }))

  it('only the fare changes, so only transport (and the buffer on it) moves', () => {
    const rows = partSpreads(costs)!
    const by = Object.fromEntries(rows.map((r) => [r.key, r.spread]))
    expect(by.lodging.sd).toBe(0)
    expect(by.food.sd).toBe(0)
    expect(by.transport.sd).toBeGreaterThan(0)
    expect(by.total.avg).toBeCloseTo(costs.reduce((s, c) => s + c.total, 0) / 4)
  })
  it('skips quarters with no cost row and returns null with none', () => {
    expect(partSpreads([null, null, null, null])).toBeNull()
    expect(partSpreads([costs[0], null, null, null])![0].spread.values).toHaveLength(1)
    expect(partSpreads([null, null, costs[2], null])![0].spread.quarters).toEqual([3])
  })
  it('compares fly and drive over the same quarters', () => {
    const m = modeSpreads([q(100), q(120), null, q(160)], trip)
    expect(m.map((x) => x.mode)).toEqual(['fly', 'drive'])
    expect(m[0].total.values).toHaveLength(3)
    expect(m[0].total.quarters).toEqual([1, 2, 4])
    expect(m[1].transport.sd).toBeCloseTo(0, 6) // gas does not depend on the fare
  })
  it('spreads only the offered modes', () => {
    const m = modeSpreads([q(100), q(120), null, q(160)], trip, ['drive'])
    expect(m.map((x) => x.mode)).toEqual(['drive'])
  })
  it('words name the biggest and the most moving part', () => {
    const a = spreadAnswer(partSpreads(costs))!
    expect(a.title).toMatch(/^About \$[\d,]+ on average/)
    expect(a.detail).toContain('Transport moves the most')
  })
})
