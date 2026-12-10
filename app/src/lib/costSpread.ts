// "Average versus variance across the four quarters" for the How much block (a professor's request: no per-quarter bars, show how
// much each cost moves between quarters instead). Pure; every number comes from models/cost.ts tripCost, nothing is estimated here.
// Variance is the population variance of the four quarterly values (dollars squared); the chart shows its square root, the standard
// deviation, which is in dollars and so can be read against the average.
import type { CostRow, Quarter } from '../data/schema'
import { tripCost, type TravelMode, type TripCost, type TripParams } from '../models/cost'
import { usd } from './money'

export interface Spread {
  /** The four quarterly values that were used, in Q1..Q4 order (quarters with no cost row are left out). */
  values: number[]
  /** Quarter represented by each value; missing quarters are not collapsed onto the wrong label. */
  quarters: Quarter[]
  avg: number
  /** Population variance, dollars squared. */
  variance: number
  /** Square root of the variance, dollars. */
  sd: number
  min: number
  max: number
  /** sd as a share of the average (coefficient of variation), 0 when the average is 0. */
  cv: number
}

export function spreadOf(values: number[], quarters: Quarter[] = []): Spread | null {
  if (values.length === 0) return null
  const avg = values.reduce((s, v) => s + v, 0) / values.length
  const variance = values.reduce((s, v) => s + (v - avg) ** 2, 0) / values.length
  const sd = Math.sqrt(variance)
  return { values, quarters, avg, variance, sd, min: Math.min(...values), max: Math.max(...values), cv: avg === 0 ? 0 : sd / avg }
}

export type SpreadPart = 'transport' | 'lodging' | 'food' | 'activity' | 'buffer'
export const SPREAD_ORDER: SpreadPart[] = ['transport', 'lodging', 'food', 'activity', 'buffer']
export const SPREAD_LABEL: Record<SpreadPart, string> = {
  transport: 'Transport', lodging: 'Lodging', food: 'Food', activity: 'Entry and permit', buffer: 'Buffer and other, 15%',
}

export interface SpreadRow { key: string; label: string; spread: Spread }

/** One row per cost part for the chosen way of getting there, plus the total as the last row. Null when no quarter has data. */
export function partSpreads(costs: (TripCost | null)[]): SpreadRow[] | null {
  const have = costs.flatMap((c, i) => c ? [{ cost: c, quarter: (i + 1) as Quarter }] : [])
  if (!have.length) return null
  const quarters = have.map((x) => x.quarter)
  const rows: SpreadRow[] = SPREAD_ORDER.map((p) => ({ key: p, label: SPREAD_LABEL[p], spread: spreadOf(have.map((x) => x.cost[p]), quarters)! }))
  rows.push({ key: 'total', label: 'Whole trip', spread: spreadOf(have.map((x) => x.cost.total), quarters)! })
  return rows
}

/** Fly and Drive, each over the four quarters: the transport part and the whole trip. */
export interface ModeSpread { mode: TravelMode; label: string; transport: Spread; total: Spread; parts: Record<SpreadPart, Spread> }

export function modeSpreads(rows: (CostRow | null)[], p: Omit<TripParams, 'mode'>, modes: readonly TravelMode[] = ['fly', 'drive']): ModeSpread[] {
  const have = rows.flatMap((r, i) => r ? [{ row: r, quarter: (i + 1) as Quarter }] : [])
  if (!have.length) return []
  return modes.map((mode) => {
    const costs = have.map(({ row }) => tripCost(row, { ...p, mode }))
    const quarters = have.map(({ quarter }) => quarter)
    const parts = Object.fromEntries(SPREAD_ORDER.map((k) => [k, spreadOf(costs.map((c) => c[k]), quarters)!])) as Record<SpreadPart, Spread>
    return { mode, label: mode === 'fly' ? 'Fly' : 'Drive', transport: parts.transport, total: spreadOf(costs.map((c) => c.total), quarters)!, parts }
  })
}

/** Heading and answer: "About $2,372 on average, moving about $58 between quarters" and which part moves most. */
export function spreadAnswer(rows: SpreadRow[] | null): { title: string; detail: string } | null {
  if (!rows) return null
  const total = rows.find((r) => r.key === 'total')!.spread
  const parts = rows.filter((r) => r.key !== 'total')
  const biggest = parts.reduce((a, r) => (r.spread.avg > a.spread.avg ? r : a))
  const moves = parts.reduce((a, r) => (r.spread.sd > a.spread.sd ? r : a))
  const title = `About ${usd(total.avg)} on average, within ${usd(total.sd)} either way between quarters`
  const detail = `${biggest.label} is the biggest part, ${Math.round((biggest.spread.avg / total.avg) * 100)}% of the average. ${moves.label} moves the most between quarters, by ${usd(moves.spread.sd)}.`
  return { title, detail }
}
