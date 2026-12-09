export type NumericRange = readonly [number, number]

/** Fit a slider to current observations while keeping any active thresholds visible. */
export function rangeForValues(
  values: readonly number[],
  step: number,
  fallback: NumericRange,
  preserve: readonly number[] = [],
  lowerBound?: number,
): [number, number] {
  const increment = Number.isFinite(step) && step > 0 ? step : 1
  const observed = values.filter((value) => Number.isFinite(value))
  const preserved = preserve.filter((value) => Number.isFinite(value))
  const candidates = observed.length > 0
    ? [...observed, ...preserved]
    : [...fallback, ...preserved]

  let min = Math.floor(Math.min(...candidates) / increment) * increment
  let max = Math.ceil(Math.max(...candidates) / increment) * increment
  if (lowerBound !== undefined && Number.isFinite(lowerBound)) min = Math.min(min, lowerBound)
  if (min === max) {
    if (lowerBound !== undefined && min <= lowerBound) max += increment
    else {
      min -= increment
      max += increment
    }
  }
  return [min, max]
}
