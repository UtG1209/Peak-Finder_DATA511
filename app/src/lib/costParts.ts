export type Part = 'transport' | 'lodging' | 'food' | 'activity' | 'buffer'
export const PART_LABEL: Record<Part, string> = { lodging: 'Lodging', food: 'Food', transport: 'Transport', activity: 'Park fees and permits', buffer: 'Buffer (15%)' }
/** Short names for direct labels on the bars. */
export const PART_SHORT: Record<Part, string> = { lodging: 'Lodging', food: 'Food', transport: 'Transport', activity: 'Fees', buffer: 'Buffer' }
/** Stack order, bottom to top (v2: the biggest part, getting there, at the base). */
export const PART_ORDER: Part[] = ['transport', 'lodging', 'food', 'activity', 'buffer']
/** Words for the direct labels beside the selected bar (v2). */
export const PART_DIRECT: Record<Part, string> = { transport: 'Transport', lodging: 'Lodging', food: 'Food', activity: 'Entry and permit', buffer: 'Buffer, 15%:' }

/** Words under a quarter label: "best and cheapest", "cheapest", "best fit" or nothing (shown with words, never colour alone). */
export function quarterNote(q: number, cheapest: number | null, best: number | null): string {
  const c = q === cheapest
  const b = q === best
  return c && b ? 'best and cheapest' : c ? 'cheapest' : b ? 'best fit' : ''
}

export interface CalloutIn { key: string; y: number; h: number }
/**
 * Places callout labels in one column so none overlaps: each wants to be centred on `y` (its slice), `gap` px apart at least, all inside [top, bottom].
 * Returns the top edge of each label by key. Labels keep their order from top to bottom.
 */
export function spreadCallouts(items: CalloutIn[], gap: number, top: number, bottom: number): Map<string, number> {
  const sorted = [...items].sort((a, b) => a.y - b.y)
  const tops = sorted.map((i) => i.y - i.h / 2)
  for (let i = 0; i < sorted.length; i++) {
    const min = i === 0 ? top : tops[i - 1] + sorted[i - 1].h + gap
    if (tops[i] < min) tops[i] = min
  }
  // if the stack ran past the bottom, pull it back up
  for (let i = sorted.length - 1; i >= 0; i--) {
    const max = (i === sorted.length - 1 ? bottom : tops[i + 1] - gap) - sorted[i].h
    if (tops[i] > max) tops[i] = max
  }
  return new Map(sorted.map((it, i) => [it.key, tops[i]]))
}
