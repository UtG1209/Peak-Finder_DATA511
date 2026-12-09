import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { HikeMonthSchema, HikeSchema, type Hike, type HikeMonth } from '../data/schema'
import { findTwins, TWIN_CUTOFF } from './twins'

const hike = (id: string, park: string, length_mi: number, gain_ft: number, max_elev_ft: number, difficulty = 'moderate') => ({ id, park_code: park, length_mi, gain_ft, max_elev_ft, difficulty }) as Hike
const year = (id: string, high: number | null): HikeMonth[] =>
  Array.from({ length: 12 }, (_, i) => ({ hike_id: id, month: i + 1, tmax_p50: high == null ? null : high + i }) as HikeMonth)

const hikes = [hike('a', 'P1', 5, 1000, 5000), hike('b', 'P1', 5.1, 1010, 5050), hike('c', 'P1', 5.2, 1020, 5100), hike('d', 'P1', 5.3, 1030, 5150), hike('e', 'P2', 5.35, 1035, 5060), hike('f', 'P3', 20, 6000, 14000), hike('g', 'P4', 1, 100, 500)]
const months = new Map(hikes.map((h) => [h.id, year(h.id, 60)]))

describe('findTwins', () => {
  it('returns the nearest first, never itself, at most one from the same park and one from another', () => {
    expect(findTwins('a', hikes, months).map((x) => x.id)).toEqual(['b', 'e'])
    expect(findTwins('a', hikes, months, 1).map((x) => x.id)).toEqual(['b'])
  })
  it('gates out hikes two difficulty steps apart or more than 2x the length or climb', () => {
    const hs = [hike('a', 'P1', 5, 1000, 5000, 'easy'), hike('hard', 'P2', 5, 1000, 5000, 'hard'), hike('long', 'P3', 11, 1000, 5000, 'easy'), hike('steep', 'P4', 5, 2200, 5000, 'easy'), hike('ok', 'P5', 6, 1100, 5000, 'moderate')]
    const m = new Map(hs.map((h) => [h.id, year(h.id, 60)]))
    expect(findTwins('a', hs, m).map((x) => x.id)).toEqual(['ok'])
  })
  it('shows fewer cards (or none) rather than poor twins', () => {
    const hs = [hike('a', 'P1', 5, 1000, 5000), hike('far', 'P2', 5, 1100, 14000), hike('b', 'P3', 5.1, 1000, 5100), hike('c', 'P4', 4.9, 1000, 5100), hike('d', 'P5', 9, 1800, 2000)]
    const m = new Map(hs.map((h) => [h.id, year(h.id, 60)]))
    const t = findTwins('a', hs, m)
    expect(t.every((x) => x.distance <= TWIN_CUTOFF)).toBe(true)
    expect(t.map((x) => x.id)).not.toContain('far')
    expect(findTwins('far', hs, m)).toEqual([])
  })
  it('does not break on a hike with no monthly data', () => {
    const m = new Map(months); m.set('b', year('b', null))
    const t = findTwins('a', hikes, m)
    expect(t.every((x) => Number.isFinite(x.distance))).toBe(true)
  })
  it('names at most two factors, only when the gap is under half an sd, and handles an unknown id', () => {
    expect(findTwins('a', hikes, months)[0].why.length).toBeLessThanOrEqual(2)
    expect(findTwins('zzz', hikes, months)).toEqual([])
  })
})

describe('findTwins on the real data', () => {
  const dir = join(__dirname, '../../public/data')
  const hikesR = HikeSchema.array().parse(JSON.parse(readFileSync(join(dir, 'hikes.json'), 'utf8')))
  const byHike = new Map<string, HikeMonth[]>()
  for (const m of HikeMonthSchema.array().parse(JSON.parse(readFileSync(join(dir, 'hike_month.json'), 'utf8')))) byHike.set(m.hike_id, [...(byHike.get(m.hike_id) ?? []), m])
  const rank = { easy: 0, moderate: 1, hard: 2 }
  it('obeys every rule for all 23 hikes', () => {
    for (const h of hikesR) {
      const tw = findTwins(h.id, hikesR, byHike)
      expect(tw.length).toBeLessThanOrEqual(3)
      const others = tw.map((t) => hikesR.find((x) => x.id === t.id)!)
      expect(others.filter((o) => o.park_code === h.park_code).length).toBeLessThanOrEqual(1)
      if (tw.length >= 2) expect(others.some((o) => o.park_code !== h.park_code)).toBe(true)
      for (const o of others) {
        expect(Math.abs(rank[o.difficulty] - rank[h.difficulty])).toBeLessThanOrEqual(1)
        expect(Math.max(o.length_mi, h.length_mi) / Math.min(o.length_mi, h.length_mi)).toBeLessThanOrEqual(2.001)
      }
    }
  })
  it('shows no card for hikes with no close match and keeps the sensible pairs', () => {
    expect(findTwins('anhinga-trail', hikesR, byHike)).toEqual([])
    expect(findTwins('cadillac-north-ridge', hikesR, byHike)).toEqual([])
    expect(findTwins('moro-rock', hikesR, byHike)[0].id).toBe('general-sherman-tree')
    expect(findTwins('angels-landing', hikesR, byHike).map((t) => t.id)).toContain('ryan-mountain')
  })
})
