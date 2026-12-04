// "How much" chart, two views of the same four quarters (average and variance, not one bar per quarter):
//  1. A stacked bar of the AVERAGE trip, for flying and for driving side by side: how the money splits (transport, lodging, food,
//     entry and permit, buffer). Parts add up to a whole, so stacking is the right form.
//  2. How much each part MOVES between quarters: Q1..Q4 as four dots on a scale zoomed to that part's own range, with the average
//     tick and the standard deviation. A shared dollar scale would hide it (the parts differ by thousands, the variance by tens).
// Plain HTML and CSS on tokens, both themes. Rows in view 2 are buttons: Enter shows the four numbers and their sources.
import { usd } from '../../lib/money'
import { SPREAD_LABEL, SPREAD_ORDER, type ModeSpread, type Spread, type SpreadRow } from '../../lib/costSpread'

interface Props {
  rows: SpreadRow[]
  modes: ModeSpread[]
  /** The mode the "What if" panel has chosen: its stacked bar is marked. */
  mode: string
  active: string | null
  onSelect: (key: string | null) => void
}

const pct = (n: number) => `${(n * 100).toFixed(1)}%`
const QUARTER_DOTS = ['Q1', 'Q2', 'Q3', 'Q4']

/** Dots for the four quarters on a scale that spans this part's own min..max (with room either side). */
function Moves({ s }: { s: Spread }) {
  const range = s.max - s.min
  const flat = range < 0.5
  const pad = flat ? 1 : range * 0.25
  const lo = s.min - pad
  const at = (v: number) => ((v - lo) / (range + 2 * pad)) * 100
  return (
    <span className={`sp-moves${flat ? ' flat' : ''}`} aria-hidden="true">
      <i className="sp-avg" style={{ left: `${at(s.avg)}%` }} />
      {s.values.map((v, i) => <i key={i} className="sp-dot" style={{ left: `${at(v)}%` }} title={`${QUARTER_DOTS[i]} ${usd(v)}`} />)}
    </span>
  )
}

export function CostSpread({ rows, modes, mode, active, onSelect }: Props) {
  const max = Math.max(1, ...modes.map((m) => m.total.avg))
  const parts = rows.filter((r) => r.key !== 'total')
  return (
    <div className="costspread">
      <h3 className="sp-h">The average trip, and where the money goes</h3>
      <ul className="sp-stacks" aria-label="Average trip cost, stacked by part, for flying and for driving">
        {modes.map((m) => (
          <li key={m.mode} className={m.mode === mode ? 'mine' : ''}>
            <span className="sp-name">{m.label}{m.mode === mode ? <small> (your choice)</small> : null}</span>
            <span className="sp-stack" style={{ width: `${(m.total.avg / max) * 100}%` }}>
              {SPREAD_ORDER.map((k) => {
                const v = m.parts[k].avg
                const share = (v / m.total.avg) * 100
                return (
                  <i key={k} className={`sp-seg p-${k}`} style={{ flexGrow: v }} title={`${SPREAD_LABEL[k]} ${usd(v)}`}>
                    {share >= 11 && <span>{usd(v)}</span>}
                  </i>
                )
              })}
            </span>
            <span className="sp-nums"><b className="num"><span className="sr-only">Average whole trip </span>{usd(m.total.avg)}</b></span>
            <span className="sr-only">{SPREAD_ORDER.map((k) => `${SPREAD_LABEL[k]} ${usd(m.parts[k].avg)}`).join(', ')}.</span>
          </li>
        ))}
      </ul>
      <ul className="sp-legend" aria-hidden="true">
        {SPREAD_ORDER.map((k) => <li key={k}><i className={`sw p-${k}`} />{SPREAD_LABEL[k]}</li>)}
      </ul>

      <h3 className="sp-h">How much each part moves between quarters</h3>
      <p className="sp-lead">Each dot is one quarter, the tick is the average. Every row has its own scale, so small moves show.</p>
      <ul className="sp-rows" aria-label="Variance of each part across the four quarters, for your chosen way of getting there">
        {parts.map((r) => (
          <li key={r.key}>
            <button type="button" className={`sp-row${active === r.key ? ' on' : ''}`} aria-pressed={active === r.key} data-spread={r.key} onClick={() => onSelect(active === r.key ? null : r.key)}>
              <span className="sp-name">{r.label}</span>
              <Moves s={r.spread} />
              <span className="sp-nums">
                <b className="num"><span className="sr-only">Average </span>{usd(r.spread.avg)}</b>
                <span className="sp-sd">{r.spread.sd < 0.5 ? 'same every quarter' : <>± {usd(r.spread.sd)}, {pct(r.spread.cv)}</>}<span className="sr-only"> standard deviation</span></span>
              </span>
            </button>
          </li>
        ))}
        {rows.filter((r) => r.key === 'total').map((r) => (
          <li key="total" className="sp-total">
            <button type="button" className={`sp-row${active === 'total' ? ' on' : ''}`} aria-pressed={active === 'total'} data-spread="total" onClick={() => onSelect(active === 'total' ? null : 'total')}>
              <span className="sp-name">Whole trip</span>
              <Moves s={r.spread} />
              <span className="sp-nums">
                <b className="num"><span className="sr-only">Average </span>{usd(r.spread.avg)}</b>
                <span className="sp-sd">± {usd(r.spread.sd)}, {pct(r.spread.cv)}<span className="sr-only"> standard deviation</span></span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <details className="sp-table">
        <summary>Show as table</summary>
        <div className="strip-scroll" tabIndex={0} role="region" aria-label="Average and variance table, scrolls sideways on small screens">
          <table className="cptable">
            <caption>Typical cost over the four quarters. Variance is in dollars squared; the standard deviation is its square root.</caption>
            <thead><tr><th scope="col">Part</th><th scope="col">Average</th><th scope="col">Variance ($²)</th><th scope="col">Std. deviation</th><th scope="col">Spread</th><th scope="col">Lowest quarter</th><th scope="col">Highest quarter</th></tr></thead>
            <tbody>
              {[...rows.map((r) => ({ key: r.key, label: r.label, s: r.spread })), ...modes.map((m) => ({ key: `mode-${m.mode}`, label: `Whole trip, ${m.mode === 'fly' ? 'flying' : 'driving'}`, s: m.total }))].map(({ key, label, s }) => (
                <tr key={key}>
                  <th scope="row">{label}</th><td>{usd(s.avg)}</td><td>{Math.round(s.variance).toLocaleString('en-US')}</td><td>{usd(s.sd)}</td><td>{pct(s.cv)}</td><td>{usd(s.min)}</td><td>{usd(s.max)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
