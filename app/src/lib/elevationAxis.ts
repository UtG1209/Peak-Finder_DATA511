import type { Units } from './units'

/** Keep near-flat routes readable instead of asking D3 for ticks over a zero-width domain. */
export function elevationDomain(min: number, max: number, units: Units): [number, number] {
  const minSpan = units === 'metric' ? 2 : 10
  if (max - min >= minSpan) return [min, max]
  const centre = (min + max) / 2
  return [centre - minSpan / 2, centre + minSpan / 2]
}

/** D3 can return numerically distinct ticks that collapse to the same rendered elevation. */
export function uniqueElevationTicks(values: number[]): number[] {
  const seen = new Set<number>()
  return values.flatMap((value) => {
    const stable = Number(value.toPrecision(12))
    if (seen.has(stable)) return []
    seen.add(stable)
    return [stable]
  })
}
