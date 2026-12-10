import { describe, expect, it } from 'vitest'
import { costSeaAngelsQ3, travelSeaAngels } from '../test/fixtures'
import { flyOffered, offeredModes, tripCost } from './cost'

describe('tripCost', () => {
  it('Angels Landing from Seattle, Q3, 2 people, 3 nights, flying', () => {
    const c = tripCost(costSeaAngelsQ3, { travellers: 2, nights: 3, mode: 'fly' })
    expect(c.transport).toBeCloseTo(169.78 * 2 * 2 + 60 * 4, 2) // 919.12
    expect(c.lodging).toBeCloseTo(110 * 3 * 1 * 1.12, 2) // 369.60, one room
    expect(c.food).toBeCloseTo(68 * 3.5 * 2, 2) // 476
    expect(c.activity).toBeCloseTo(35 + 6, 2) // entry + permit
    const subtotal = c.transport + c.lodging + c.food + c.activity
    expect(c.buffer).toBeCloseTo(subtotal * 0.15, 6)
    expect(c.total).toBeCloseTo(subtotal * 1.15, 6)
    expect(c.total).toBeCloseTo(2076.58, 1) // (679.12 + 240 + 369.60 + 476 + 41) x 1.15
  })

  it('driving uses gas for the round trip and one vehicle per 4 people', () => {
    const c = tripCost(costSeaAngelsQ3, { travellers: 5, nights: 2, mode: 'drive' })
    expect(c.transport).toBeCloseTo(((1060 * 2) / 25) * 4.1 * 2, 2) // 2 vehicles
    expect(c.lodging).toBeCloseTo(110 * 2 * 3 * 1.12, 2) // 3 rooms for 5
  })

  it('caps the entry fee at the $80 annual pass', () => {
    const row = { ...costSeaAngelsQ3, entry_fee_vehicle: 35 }
    // 9 travellers -> 3 vehicles x $35 = $105, capped at $80
    expect(tripCost(row, { travellers: 9, nights: 1, mode: 'fly' }).activity).toBeCloseTo(80 + 6, 2)
  })

  it('exposes line items for the popover', () => {
    const c = tripCost(costSeaAngelsQ3, { travellers: 1, nights: 1, mode: 'fly' })
    expect(c.lines.transport.map((l) => l.source)).toEqual(['fare', 'car'])
    expect(c.lines.activity.map((l) => l.source)).toEqual(['fees', 'fees'])
  })
  it('nights are whole and never below one', () => {
    const one = tripCost(costSeaAngelsQ3, { travellers: 1, nights: 1, mode: 'fly' })
    expect(tripCost(costSeaAngelsQ3, { travellers: 1, nights: 0, mode: 'fly' }).total).toBe(one.total)
    expect(tripCost(costSeaAngelsQ3, { travellers: 1, nights: 1.5, mode: 'fly' }).lodging).toBeCloseTo(tripCost(costSeaAngelsQ3, { travellers: 1, nights: 2, mode: 'fly' }).lodging)
  })
})

describe('flyOffered', () => {
  it('offers flying from Seattle to Angels Landing: faster door to door and a fare', () => {
    expect(flyOffered(travelSeaAngels, costSeaAngelsQ3)).toBe(true)
    expect(offeredModes(travelSeaAngels, costSeaAngelsQ3)).toEqual(['fly', 'drive'])
  })
  it('hides flying for Skyline Trail from Seattle: the drive (2.7 h) beats flying via PDX (6.1 h)', () => {
    const skyline = { ...travelSeaAngels, hike_id: 'skyline-trail', drive_hr: 2.7, fly_drive_hr: 6.1, airport: 'PDX', default_mode: 'drive' as const }
    expect(flyOffered(skyline, { ...costSeaAngelsQ3, hike_id: 'skyline-trail' })).toBe(false)
    expect(offeredModes(skyline, costSeaAngelsQ3)).toEqual(['drive'])
  })
  it('hides flying when the quarter has no fare, or there is no travel or cost row', () => {
    expect(flyOffered(travelSeaAngels, { ...costSeaAngelsQ3, fare_one_way: 0 })).toBe(false)
    expect(flyOffered(null, costSeaAngelsQ3)).toBe(false)
    expect(flyOffered(travelSeaAngels, null)).toBe(false)
  })
})
