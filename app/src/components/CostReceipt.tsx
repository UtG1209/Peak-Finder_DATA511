// The trip cost as a till receipt: every line item with its arithmetic, a subtotal, the 15% buffer and the total, for the chosen quarter,
// way of getting there, party and nights. It updates live with the "What if" controls. Numbers come from models/cost.ts tripCost (nothing is
// recomputed here), so the receipt always agrees with the chart. Typical, from past data: the footer says so.
import type { Meta } from '../data/schema'
import { BUFFER_RATE, type CostLine, type TripCost } from '../models/cost'
import { fmtNights } from '../lib/money'

interface Props {
  hikeName: string
  parkName: string
  city: string
  mode: 'fly' | 'drive'
  quarterLabel: string // "Q3 · Jul to Sep"
  travellers: number
  nights: number
  cost: TripCost
  sources: Meta['cost_sources']
}

const money = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/** "Flights (2 × 2 × $169.78)" -> ["Flights", "2 × 2 × $169.78"]. */
const split = (label: string): [string, string | null] => {
  const m = label.match(/^(.*?) \((.*)\)$/)
  return m ? [m[1], m[2]] : [label, null]
}

const SECTIONS: { key: 'transport' | 'lodging' | 'food' | 'activity'; title: string }[] = [
  { key: 'transport', title: 'Getting there' },
  { key: 'lodging', title: 'Lodging' },
  { key: 'food', title: 'Food' },
  { key: 'activity', title: 'Park fees' },
]

export function CostReceipt({ hikeName, city, mode, quarterLabel, travellers, nights, cost, sources }: Props) {
  const subtotal = cost.total - cost.buffer
  const srcOf = (l: CostLine) => sources[l.source]?.label
  // one row per line item; its arithmetic and source are one hover (or focus) away instead of printed under every row
  const lines = SECTIONS.flatMap(({ key }) => cost.lines[key].filter((l) => l.amount > 0 || key !== 'activity'))
  return (
    <section className="receipt" aria-label={`Trip receipt: ${money(cost.total)} in total`}>
      <header>
        <p className="r-brand">PEAK FINDER</p>
        <p className="r-hike">{hikeName}</p>
        <p className="r-meta">{city} · {mode === 'fly' ? 'Flying' : 'Driving'} · {quarterLabel}</p>
        <p className="r-meta">{travellers} {travellers === 1 ? 'traveller' : 'travellers'}, {fmtNights(nights)}</p>
      </header>

      <p className="r-rule" aria-hidden="true" />
      <ul className="r-items">
        {lines.map((l) => {
          const [name, how] = split(l.label)
          const tip = how ? `${how}${srcOf(l) ? `, ${srcOf(l)}` : ''}` : srcOf(l)
          return (
            <li key={l.label} title={tip} tabIndex={tip ? 0 : undefined}>
              <span className="r-name">{name}</span>
              <span className="r-amt">{money(l.amount)}</span>
              {tip && <span className="sr-only">{tip}</span>}
            </li>
          )
        })}
      </ul>

      <div className="r-sum">
        <p className="r-rule" aria-hidden="true" />
        <p className="r-line"><span>Subtotal</span><span>{money(subtotal)}</span></p>
        <p className="r-line"><span>Buffer, {Math.round(BUFFER_RATE * 100)}%</span><span>{money(cost.buffer)}</span></p>
        <p className="r-rule thick" aria-hidden="true" />
        <p className="r-line r-total"><span>TOTAL</span><span>{money(cost.total)}</span></p>
        <p className="r-line r-each"><span>Per traveller</span><span>{money(cost.total / travellers)}</span></p>
      </div>
      <footer>
        <p className="r-rule" aria-hidden="true" />
        <p>Typical, from past data. Not a price quote.</p>
      </footer>
    </section>
  )
}
