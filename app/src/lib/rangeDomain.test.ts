import { describe, expect, it } from 'vitest'
import { rangeForValues } from './rangeDomain'

describe('rangeForValues', () => {
  it('fits the observed values to rounded slider bounds', () => {
    expect(rangeForValues([21, 41, 67], 10, [0, 110])).toEqual([20, 70])
  })

  it('includes active limits even when they extend beyond the data', () => {
    expect(rangeForValues([1200, 2400, 4200], 100, [500, 6000], [1000, 5000])).toEqual([1000, 5000])
  })

  it('uses the fallback when data is empty', () => {
    expect(rangeForValues([], 1, [0, 30], [5, 8])).toEqual([0, 30])
  })

  it('keeps a meaningful lower limit available below the cheapest observation', () => {
    expect(rangeForValues([3200, 5100], 100, [500, 6000], [], 0)).toEqual([0, 5100])
  })

  it('does not make a zero-only scale negative', () => {
    expect(rangeForValues([0, 0], 1, [0, 30], [], 0)).toEqual([0, 1])
  })

  it('pads a single value so the slider always has a usable span', () => {
    expect(rangeForValues([4], 1, [0, 30])).toEqual([3, 5])
  })

  it('ignores non-finite observations', () => {
    expect(rangeForValues([Number.NaN, 4, Number.POSITIVE_INFINITY], 1, [0, 30])).toEqual([3, 5])
  })
})
