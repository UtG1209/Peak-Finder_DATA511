// "How much" chart, built with the dataviz skill (form -> colour -> marks -> hover -> accessibility). Average and variance, not one bar per quarter:
//  1. A hero figure and one sentence: what the typical trip costs and how flying compares with driving.
//  2. A stacked horizontal bar chart of the AVERAGE trip, flying and driving on one dollar axis (the parts add up to a whole, so stacking is right):
//     24 px bars, 2 px surface gaps, 4 px rounded data end, square at the baseline, a label inside a segment only when it fits, one total at the bar end.
//  3. How much each part MOVES between quarters: Q1 to Q4 as four dots on that row's own zoomed scale (a shared dollar scale hides a move of tens of
//     dollars next to thousands), the middle band of the range, the average tick, the extremes labelled. Parts that never move are one quiet line.
// Every value a tooltip shows is also in the labels or in "Show as table". Plain HTML and CSS on tokens (--viz-*, validated for both themes).
import { useLayoutEffect, useRef, useState, type FocusEvent, type PointerEvent } from 'react'
import { scaleLinear, ticks } from 'd3'
import { usd } from '../../lib/money'
import { spreadCallouts } from '../../lib/costParts'
import { SPREAD_LABEL, SPREAD_ORDER, type ModeSpread, type Spread, type SpreadPart, type SpreadRow } from '../../lib/costSpread'

interface Props {
  rows: SpreadRow[]
  modes: ModeSpread[]
  /** The mode the "What if" panel has chosen: its bar is the one the hero figure describes. */
  mode: string
  active: string | null
  onSelect: (key: string | null) => void
}

const pct = (n: number) => `${(n * 100).toFixed(1)}%`
const Q = ['Q1', 'Q2', 'Q3', 'Q4']
const PAD_PX = 10 // room either side of a label inside a segment
const CHAR_PX = 8.6 // px per character of the 15 px bold figures inside a segment
const LABEL_CHAR_PX = 7.2 // px per character of a 12 px leader label
const BAR_H = 52
const LEAD_H = 46 // room under a bar for leader labels

interface Tip { x: number; y: number; title: string; value: string; note?: string; part?: SpreadPart }

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(640)
  // measured before the first paint, so a phone never flashes the wide layout
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setW(Math.round(el.getBoundingClientRect().width))
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

/** Dots for the four quarters on a scale that spans this part's own range, with the extremes named. */
function Moves({ s, show }: { s: Spread; show: (e: PointerEvent | FocusEvent, t: Omit<Tip, 'x' | 'y'>) => void }) {
  const range = s.max - s.min
  const pad = range * 0.3
  const lo = s.min - pad
  const at = (v: number) => ((v - lo) / (range + 2 * pad)) * 100
  const idxMin = s.values.indexOf(s.min)
  const idxMax = s.values.lastIndexOf(s.max)
  const sorted = [...s.values].sort((a, b) => a - b)
  const [q25, q75] = [Math.min(sorted[1], sorted[sorted.length - 2]), Math.max(sorted[1], sorted[sorted.length - 2])]
  return (
    <span className="sp-moves">
      <i className="sp-range" style={{ left: `${at(s.min)}%`, width: `${at(s.max) - at(s.min)}%` }} aria-hidden="true" />
      <i className="sp-mid" style={{ left: `${at(q25)}%`, width: `${Math.max(0.5, at(q75) - at(q25))}%` }} aria-hidden="true" />
      <i className="sp-avg" style={{ left: `${at(s.avg)}%` }} aria-hidden="true" />
      {s.values.map((v, i) => (
        <i key={i} className="sp-dot" style={{ left: `${at(v)}%` }} aria-hidden="true"
          onPointerMove={(e) => show(e, { title: Q[i], value: usd(v), note: `${v >= s.avg ? '+' : '-'}${usd(Math.abs(v - s.avg))} from the average` })} />
      ))}
      <span className="sp-end" style={{ left: `${at(s.min)}%` }}><small>{Q[idxMin]}</small>{usd(s.min)}</span>
      <span className="sp-end" style={{ left: `${at(s.max)}%` }}><small>{Q[idxMax]}</small>{usd(s.max)}</span>
    </span>
  )
}

export function CostSpread({ rows, modes, mode, active, onSelect }: Props) {
  const [plotRef, plotW] = useWidth<HTMLDivElement>()
  const [tip, setTip] = useState<Tip | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const show = (e: PointerEvent | FocusEvent, t: Omit<Tip, 'x' | 'y'>) => {
    const r = root.current?.getBoundingClientRect()
    const target = 'clientX' in e ? { x: e.clientX, y: e.clientY } : (() => { const b = (e.currentTarget as HTMLElement).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top } })()
    if (r) setTip({ ...t, x: target.x - r.left, y: target.y - r.top })
  }
  const hide = () => setTip(null)

  const mine = modes.find((m) => m.mode === mode) ?? modes[0]
  const other = modes.find((m) => m !== mine)
  const max = Math.max(1, ...modes.map((m) => m.total.avg))
  const axis = scaleLinear().domain([0, max]).nice(4)
  const axisTicks = ticks(0, axis.domain()[1], plotW < 420 ? 2 : 4)
  const top = axis.domain()[1]
  const parts = rows.filter((r) => r.key !== 'total')
  const total = rows.find((r) => r.key === 'total')!

  let saving: string | null = null
  if (mine && other) {
    const d = mine.total.avg - other.total.avg
    if (Math.abs(d) >= 1) saving = `${other.label === 'Drive' ? 'Driving' : 'Flying'} would cost ${usd(Math.abs(d))} ${d > 0 ? 'less' : 'more'} (${Math.round((Math.abs(d) / mine.total.avg) * 100)}%).`
  }

  const rowButton = (r: SpreadRow, body: React.ReactNode, cls = '') => (
    <button type="button" className={`sp-row ${cls}${active === r.key ? ' on' : ''}`} aria-pressed={active === r.key} data-spread={r.key} onClick={() => onSelect(active === r.key ? null : r.key)}>{body}</button>
  )

  return (
    <div className="costspread" ref={root} onPointerLeave={hide}>
      {mine && (
        <header className="sp-hero">
          <p className="sp-eyebrow">Typical trip, average of Q1 to Q4 · {mine.label === 'Fly' ? 'flying' : 'driving'}</p>
          <p className="sp-big"><span className="sr-only">Average whole trip </span>{usd(mine.total.avg)}</p>
          <p className="sp-sub">
            {total.spread.sd < 0.5 ? 'The same in every quarter.' : <>Moves about <b>± {usd(mine.total.sd)}</b> ({pct(mine.total.cv)}) between quarters.</>}{' '}{saving}
          </p>
        </header>
      )}

      <h3 className="sp-h">Where the money goes</h3>
      <div className="sp-plot">
        <div className="sp-grid" aria-hidden="true" ref={plotRef}>
          {axisTicks.map((t) => <span key={t} style={{ left: `${(t / top) * 100}%` }}><em>{usd(t)}</em></span>)}
        </div>
        <ul className="sp-stacks" aria-label="Average trip cost, stacked by part, for flying and for driving">
          {modes.map((m) => {
            const barPx = (m.total.avg / top) * plotW
            const segs = SPREAD_ORDER.map((k, i) => {
              const v = m.parts[k].avg
              const start = SPREAD_ORDER.slice(0, i).reduce((s, kk) => s + m.parts[kk].avg, 0)
              const px = (v / m.total.avg) * barPx
              const value = usd(v)
              // inside the bar only when the figure fits with room either side (never on the hatched buffer: text on stripes is hard to read)
              const inside = k !== 'buffer' && px >= value.length * CHAR_PX + PAD_PX * 2
              const named = inside && px >= 112
              const centre = ((start + v / 2) / m.total.avg) * barPx
              return { k, v, px, value, inside, named, centre }
            })
            // the rest are named under the bar on leader lines, spread so none overlaps
            const compact = plotW < 520 // a phone: no leader lines; every part is named in a wrapped list under the bar
            const out = compact ? [] : segs.filter((s) => !s.inside)
            const labelW = (s: (typeof segs)[number]) => `${SPREAD_LABEL[s.k]} ${s.value}`.length * LABEL_CHAR_PX + 8
            const lefts = spreadCallouts(out.map((s) => ({ key: s.k, y: s.centre, h: labelW(s) })), 10, 0, Math.max(barPx + 120, out.reduce((s, o) => s + labelW(o) + 10, 0)))
            return (
              <li key={m.mode} className={m.mode === mine?.mode ? 'mine' : ''}>
                <span className="sp-name">{m.label === 'Fly' ? 'Flying' : 'Driving'}{m.mode === mine?.mode ? <small>your choice</small> : null}</span>
                <span className="sp-lane" style={compact ? undefined : { height: BAR_H + (out.length ? LEAD_H : 0) }}>
                  <span className="sp-stack" style={{ width: `${(m.total.avg / top) * 100}%` }}>
                    {segs.map((s) => (
                      <i key={s.k} role="img" className={`sp-seg p-${s.k}`} style={{ flexGrow: s.v }} tabIndex={0}
                        aria-label={`${m.label === 'Fly' ? 'Flying' : 'Driving'}, ${SPREAD_LABEL[s.k]}: ${s.value}, ${Math.round((s.v / m.total.avg) * 100)}% of the trip`}
                        onPointerMove={(e) => show(e, { title: SPREAD_LABEL[s.k], value: s.value, note: `${Math.round((s.v / m.total.avg) * 100)}% of the ${usd(m.total.avg)} trip`, part: s.k })}
                        onFocus={(e) => show(e, { title: SPREAD_LABEL[s.k], value: s.value, note: `${Math.round((s.v / m.total.avg) * 100)}% of the ${usd(m.total.avg)} trip`, part: s.k })} onBlur={hide}>
                        {s.inside && <span>{s.named && <small>{SPREAD_LABEL[s.k]}</small>}{s.value}</span>}
                      </i>
                    ))}
                  </span>
                  {out.length > 0 && (
                    <svg className="sp-leads" width={Math.max(1, plotW)} height={LEAD_H} aria-hidden="true">
                      {out.map((s) => {
                        const left = lefts.get(s.k) ?? 0
                        const mid = left + labelW(s) / 2
                        return <polyline key={s.k} className="sp-leader" fill="none" points={`${s.centre},0 ${s.centre},8 ${mid},${LEAD_H - 20} ${mid},${LEAD_H - 16}`} />
                      })}
                    </svg>
                  )}
                  {out.map((s) => (
                    <span key={s.k} className="sp-callout" style={{ left: lefts.get(s.k) ?? 0, top: BAR_H + LEAD_H - 18 }} aria-hidden="true">
                      <i className={`sw p-${s.k}`} />{SPREAD_LABEL[s.k]} <b>{s.value}</b>
                    </span>
                  ))}
                  {compact && <span className="sp-chips" aria-hidden="true">{segs.map((s) => <span key={s.k}><i className={`sw p-${s.k}`} />{SPREAD_LABEL[s.k]} <b>{s.value}</b></span>)}</span>}
                  <b className="sp-total-end num" style={{ left: `calc(${(m.total.avg / top) * 100}% + 12px)` }}>{usd(m.total.avg)}</b>
                </span>
              </li>
            )
          })}
        </ul>
      </div>
      <ul className="sp-legend" aria-label="Parts of the trip">
        {SPREAD_ORDER.map((k) => <li key={k}><i className={`sw p-${k}`} />{SPREAD_LABEL[k]}</li>)}
      </ul>

      <h3 className="sp-h">How much each part moves between quarters</h3>
      <p className="sp-lead">One dot per quarter. The tick is the average, the darker band is the middle two quarters. Each row has its own scale, so small moves show.</p>
      <ul className="sp-rows" aria-label="Variance of each part across the four quarters, for your chosen way of getting there">
        {parts.map((r) => (
          <li key={r.key}>
            {r.spread.sd >= 0.5 ? rowButton(r, <>
              <span className="sp-name"><i className={`sw p-${r.key}`} />{r.label}</span>
              <Moves s={r.spread} show={show} />
              <span className="sp-nums"><b className="num"><span className="sr-only">Average </span>{usd(r.spread.avg)}</b><span className="sp-sd">± {usd(r.spread.sd)}, {pct(r.spread.cv)}<span className="sr-only"> standard deviation</span></span></span>
            </>) : rowButton(r, <>
              <span className="sp-name"><i className={`sw p-${r.key}`} />{r.label}</span>
              <span className="sp-flat">Same in every quarter</span>
              <span className="sp-nums"><b className="num"><span className="sr-only">Average </span>{usd(r.spread.avg)}</b><span className="sr-only"> standard deviation 0 dollars</span></span>
            </>, 'flat')}
          </li>
        ))}
        <li className="sp-total">
          {rowButton(total, <>
            <span className="sp-name">Whole trip</span>
            {total.spread.sd < 0.5 ? <span className="sp-flat">Same in every quarter</span> : <Moves s={total.spread} show={show} />}
            <span className="sp-nums"><b className="num"><span className="sr-only">Average </span>{usd(total.spread.avg)}</b><span className="sp-sd">± {usd(total.spread.sd)}, {pct(total.spread.cv)}<span className="sr-only"> standard deviation</span></span></span>
          </>)}
        </li>
      </ul>

      {tip && (
        <div className="sp-tip" role="status" style={{ left: tip.x, top: tip.y }}>
          <b className="num">{tip.value}</b>
          <span>{tip.part && <i className={`sw p-${tip.part}`} />}{tip.title}</span>
          {tip.note && <small>{tip.note}</small>}
        </div>
      )}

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
