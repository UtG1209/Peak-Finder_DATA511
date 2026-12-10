import { describe, expect, it } from 'vitest'
import type { Hike, HikeMonth } from '../data/schema'
import { findTwins } from './twins'

const hike = (id: string, park: string, length_mi: number, gain_ft: number, max_elev_ft: number) => ({ id, park_code: park, length_mi, gain_ft, max_elev_ft }) as Hike
const year = (id: string, high: number | null): HikeMonth[] =>
  Array.from({ length: 12 }, (_, i) => ({ hike_id: id, month: i + 1, tmax_p50: high == null ? null : high + i }) as HikeMonth)

const hikes = [hike('a', 'P1', 5, 1000, 5000), hike('b', 'P1', 5.1, 1010, 5050), hike('c', 'P1', 5.2, 1020, 5100), hike('d', 'P1', 5.3, 1030, 5150), hike('e', 'P2', 9, 3000, 9000)]
const months = new Map(hikes.map((h) => [h.id, year(h.id, h.id === 'e' ? 40 : 60)]))

describe('findTwins', () => {
  it('returns the nearest hikes first, never itself, and swaps in another park when the nearest are all one park', () => {
    const t = findTwins('a', hikes, months)
    expect(t.map((x) => x.id)).toEqual(['b', 'c', 'e'])
    expect(findTwins('a', hikes, months, 2).map((x) => x.id)).toEqual(['b', 'e'])
  })
  it('does not break on a hike with no monthly data', () => {
    const m = new Map(months); m.set('b', year('b', null))
    const t = findTwins('a', hikes, m)
    expect(t.every((x) => Number.isFinite(x.distance))).toBe(true)
  })
  it('names two factors and handles an unknown id', () => {
    expect(findTwins('a', hikes, months)[0].why).toHaveLength(2)
    expect(findTwins('zzz', hikes, months)).toEqual([])
  })
  it('ignores the difficulty label (it repeats length and gain)', () => {
    const relabelled = hikes.map((h) => ({ ...h, difficulty: h.id === 'b' ? 'hard' : 'easy' }) as Hike)
    expect(findTwins('a', relabelled, months)).toEqual(findTwins('a', hikes, months))
  })
  it('counts a one-way length twice', () => {
    const hs = [hike('a', 'P1', 10, 1000, 5000), hike('b', 'P2', 5, 1000, 5000), hike('c', 'P2', 9, 1000, 5000)]
    hs[1].length_type = 'one-way'
    expect(findTwins('a', hs, months, 1)[0].id).toBe('b')
  })
  it('shape beats temperature: a hike with the same shape in a different climate outranks a different hike with the same climate', () => {
    const hs = [
      { ...hike('a', 'P1', 5, 1000, 5000), difficulty: 'moderate', route_type: 'loop' },
      { ...hike('cold-same-shape', 'P2', 5.1, 1020, 5100), difficulty: 'moderate', route_type: 'loop' },
      { ...hike('warm-other-shape', 'P3', 12, 4000, 5000), difficulty: 'hard', route_type: 'out-and-back' },
      { ...hike('filler', 'P4', 2, 100, 3000), difficulty: 'easy', route_type: 'loop' },
    ] as Hike[]
    const m = new Map<string, HikeMonth[]>([['a', year('a', 60)], ['cold-same-shape', year('cold-same-shape', 30)], ['warm-other-shape', year('warm-other-shape', 60)], ['filler', year('filler', 60)]])
    expect(findTwins('a', hs, m, 1)[0].id).toBe('cold-same-shape')
  })
})
