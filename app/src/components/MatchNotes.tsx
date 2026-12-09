import type { FactorKey } from '../models/match'
import { MONTH_NAMES } from '../lib/quarters'
import { Icon } from './Icon'

const WORDS: Record<FactorKey, string> = { temp: 'temperature', crowd: 'crowds', smoky: 'smoky days', wet: 'wet days', travel: 'travel time', budget: 'budget' }

export const closedText = (months: number[]) => `Closed in ${months.map((m) => MONTH_NAMES[m - 1]).join(' and ')}`
export const dealbreakerText = (keys: FactorKey[]) => `Dealbreaker: ${keys.map((k) => WORDS[k]).join(', ')}`

/** Words plus an icon for the two things a match number hides: a factor at 0 and a closed month. */
export function MatchNotes({ dealbreakers, closedMonths }: { dealbreakers: FactorKey[]; closedMonths: number[] }) {
  if (!dealbreakers.length && !closedMonths.length) return null
  return (
    <span className="match-notes">
      {dealbreakers.length > 0 && <span className="match-note"><Icon name="alert" size={14} />{dealbreakerText(dealbreakers)}</span>}
      {closedMonths.length > 0 && <span className="match-note"><Icon name="alert" size={14} />{closedText(closedMonths)}</span>}
    </span>
  )
}
