import { describe, expect, it } from 'vitest'
import { elevationDomain, uniqueElevationTicks } from './elevationAxis'

describe('elevation axis', () => {
  it('gives a flat profile a useful range in imperial and metric units', () => {
    const imperial = elevationDomain(0.8 / 0.3048, 0.8 / 0.3048, 'us')
    const metric = elevationDomain(0.8, 0.8, 'metric')
    expect(imperial[1] - imperial[0]).toBe(10)
    expect(metric[1] - metric[0]).toBe(2)
  })

  it('keeps a small but real relief range centered and visible', () => {
    const domain = elevationDomain(1, 1.2, 'metric')
    expect(domain[0]).toBeCloseTo(0.1)
    expect(domain[1]).toBeCloseTo(2.1)
  })

  it('removes duplicate floating-point ticks without changing distinct ticks', () => {
    expect(uniqueElevationTicks([2.6246719160104983, 2.6246719160104988, 5, 10]))
      .toEqual([2.62467191601, 5, 10])
  })
})
