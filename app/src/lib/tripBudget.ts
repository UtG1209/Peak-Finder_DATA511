// The cost the Budget filter compares with: a typical trip for 2 travellers and 3 nights, by the hike's default way of getting there
// (the same trip the hover card quotes). Pure; the filter, the match model and the card all use it so they never disagree.
import type { DataIndex } from '../data/loaders'
import { costFor, travelFor } from '../data/loaders'
import type { Quarter } from '../data/schema'
import { tripCost } from '../models/cost'

export const BUDGET_TRIP = { travellers: 2, nights: 3 } as const

/** Typical trip cost in dollars for the hike, home city and quarter; null when there is no city or no cost row. */
export function tripTotal(index: DataIndex, hikeId: string, city: string | null, q: Quarter): number | null {
  if (!city) return null
  const row = costFor(index, hikeId, city, q)
  if (!row) return null
  const mode = travelFor(index, hikeId, city)?.default_mode ?? 'fly'
  return tripCost(row, { ...BUDGET_TRIP, mode }).total
}
