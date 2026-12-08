import { beforeAll, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { indexDataset, type DataIndex, type Dataset } from '../data/loaders'
import { AdviceSchema, CostSchema, HikeMonthSchema, HikeSchema, MetaSchema, TravelSchema } from '../data/schema'
import { bestRelaxation, countFitting, evaluate, LIST_MIN, listedRows } from './explore'
import { defaultFilters, type FilterState } from './filters'

// Uses the data files the app ships (fake or real), so this also guards the contract between lanes.
let data: Dataset
let index: DataIndex
const open = (over: Partial<FilterState> = {}): FilterState => ({ ...defaultFilters(new Date(2026, 10, 19)), ...over })

beforeAll(() => {
  const read = (f: string) => JSON.parse(readFileSync(resolve(__dirname, '../../public/data', f), 'utf8'))
  data = {
    hikes: HikeSchema.array().parse(read('hikes.json')),
    hikeMonth: HikeMonthSchema.array().parse(read('hike_month.json')),
    travel: TravelSchema.array().parse(read('travel.json')),
    cost: CostSchema.array().parse(read('cost.json')),
    advice: AdviceSchema.array().parse(read('advice.json')),
    meta: MetaSchema.parse(read('meta.json')),
  }
  index = indexDataset(data)
})

describe('evaluate', () => {
  it('scores every hike and, with every limit wide open, nothing is filtered out', () => {
    const rows = evaluate(data, index, open())
    expect(rows).toHaveLength(data.hikes.length)
    expect(countFitting(rows)).toBe(data.hikes.length)
    expect(rows.every((r) => r.result.match === 100)).toBe(true)
  })

  it('sorts fitting hikes first, then by match % (best first)', () => {
    const rows = evaluate(data, index, open({ q: 3, temp: [60, 85] }))
    const outs = rows.map((r) => r.out)
    expect(outs).toEqual([...outs].sort((a, b) => Number(a) - Number(b))) // all false, then all true
    const fit = rows.filter((r) => !r.out).map((r) => r.result.match)
    expect(fit).toEqual([...fit].sort((a, b) => b - a))
  })

  it('a hike that fails a limit stays in the list (never disappears), as a grey dot', () => {
    const rows = evaluate(data, index, open({ q: 3, temp: [10, 20] }))
    expect(rows).toHaveLength(data.hikes.length)
    expect(rows.some((r) => r.out)).toBe(true)
  })

  it('category filters (difficulty) mark other hikes as out', () => {
    const hard = evaluate(data, index, open({ diff: ['hard'] }))
    for (const r of hard) expect(r.out).toBe(r.hike.difficulty !== 'hard')
  })

  it('travel limit is ignored without a home city (UX rule 5: city changes distance)', () => {
    expect(countFitting(evaluate(data, index, open({ travel: [0, 1] })))).toBe(data.hikes.length)
  })
})

describe('bestRelaxation (the empty-state fix)', () => {
  const impossible = open({ q: 3, temp: [0, 5] })
  it('suggests the one limit to loosen, with how many hikes it brings back', () => {
    expect(countFitting(evaluate(data, index, impossible))).toBe(0)
    const fix = bestRelaxation(data, index, impossible)
    expect(fix).not.toBeNull()
    expect(fix!.gain).toBeGreaterThan(0)
    expect(fix!.label).toMatch(/temperature/)
    // applying it really does bring them back
    expect(countFitting(evaluate(data, index, { ...impossible, ...fix!.patch }))).toBe(fix!.gain)
  })
  it('returns null when there is nothing to loosen', () => {
    expect(bestRelaxation(data, index, open())).toBeNull()
  })
})

describe('listedRows (the ranked list)', () => {
  const perfect = (rows: ReturnType<typeof evaluate>) => rows.filter((r) => !r.out && Math.round(r.result.match) === 100)

  it('shows every hike at 100%, even past seven', () => {
    const rows = evaluate(data, index, open())
    expect(perfect(rows).length).toBeGreaterThan(LIST_MIN)
    expect(listedRows(rows)).toHaveLength(perfect(rows).length)
  })

  it('tops up with the next best when fewer than seven are at 100%', () => {
    const rows = evaluate(data, index, open({ temp: [60, 70], rain: [0, 5] }))
    expect(perfect(rows).length).toBeLessThan(LIST_MIN)
    const listed = listedRows(rows)
    expect(listed).toHaveLength(LIST_MIN)
    expect(listed.slice(0, perfect(rows).length)).toEqual(perfect(rows))
    // the e2e quarter test relies on this one being topped up to seven
    expect(listedRows(evaluate(data, index, open({ from: 'SEA', q: 1, temp: [60, 80] })))).toHaveLength(LIST_MIN)
  })
})

describe('budget follows the chosen trip', () => {
  it('a bigger party and more nights cost more, so the same budget keeps fewer hikes', () => {
    const base = { from: 'SEA', q: 3 as const, budget: [0, 3000] as [number, number] }
    const small = countFitting(evaluate(data, index, open({ ...base, people: 1, nights: 2 })))
    const big = countFitting(evaluate(data, index, open({ ...base, people: 6, nights: 7 })))
    expect(big).toBeLessThan(small)
  })
})
