import { describe, expect, it } from 'vitest'
import type { CostRow, Travel } from '../data/schema'
import { distanceLine, driveFacts, speedLine } from './driveFacts'

const travel = { hike_id: 'angels-landing', city: 'SEA', drive_hr: 15.6, drive_mi: 1060, airport: 'LAS', fly_drive_hr: 6.4, default_mode: 'fly' } as Travel
const row = { gas_per_gal: 4.1, mpg: 25 } as CostRow

describe('driveFacts', () => {
  it('the average speed is the distance over the hours, nothing else', () => {
    const f = driveFacts(travel, row)
    expect(f.mph).toBeCloseTo(1060 / 15.6, 6)
    expect(f.kmh).toBeCloseTo((1060 / 15.6) * 1.609344, 6)
    expect(f.km).toBeCloseTo(1060 * 1.609344, 6)
    expect(f.gasPerGal).toBe(4.1)
    expect(f.mpg).toBe(25)
  })
  it('says miles first in US units and km first in metric, with the hours', () => {
    const f = driveFacts(travel, row)
    expect(distanceLine(f, false)).toBe('1,060 mi (1,706 km), 15.6 h each way')
    expect(distanceLine(f, true)).toBe('1,706 km (1,060 mi), 15.6 h each way')
    expect(speedLine(f, false)).toBe('68 mph (109 km/h) on average, from the distance and the hours')
    expect(speedLine(f, true)).toBe('109 km/h (68 mph) on average, from the distance and the hours')
  })
  it('does not divide by zero hours', () => {
    expect(driveFacts({ ...travel, drive_hr: 0 }, row).mph).toBe(0)
  })
})
