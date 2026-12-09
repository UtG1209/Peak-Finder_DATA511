// "How much" (v2): the answer sentence, the stacked bars with direct labels, the line-item popover, and the "What if" panel with live deltas.
// Split out of Hike.tsx (Plan 5b step 1). The trip state stays in Hike because the best quarter depends on it.
import { useState } from 'react'
import { useData } from '../../data/DataContext'
import { CostSpread } from '../../components/charts/CostSpread'
import { CostReceipt } from '../../components/CostReceipt'
import { Icon } from '../../components/Icon'
import { costFor } from '../../data/loaders'
import type { CostRow, CostSource, Meta, Quarter, Travel } from '../../data/schema'
import { CITIES } from '../../lib/cities'
import { modeSpreads, partSpreads, SPREAD_LABEL, type SpreadPart } from '../../lib/costSpread'
import { whatIf } from '../../lib/costWhatIf'
import { distanceLine, driveFacts, speedLine } from '../../lib/driveFacts'
import type { FilterState } from '../../lib/filters'
import { fmtNights, fmtNightsNum, usd } from '../../lib/money'
import { tripCost, type CostLine, type TravelMode, type TripCost } from '../../models/cost'
import { QUARTERS } from '../../lib/quarters'
import './cost.css'

const QUARTER_NAME: Record<number, string> = { 1: 'Q1', 2: 'Q2', 3: 'Q3', 4: 'Q4' }
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/** Under the controls with Drive chosen: the distance, the hours, the average speed they imply, the fuel inputs and each fuel line with its source. */
function DriveFacts({ travel, row, metric, lines, src }: { travel: Travel; row: CostRow; metric: boolean; lines: CostLine[]; src: Meta['cost_sources'] }) {
  const f = driveFacts(travel, row)
  const link = (s?: CostSource) => (s ? (s.url ? <a href={s.url} target="_blank" rel="noreferrer">{s.label}</a> : s.label) : null)
  return (
    <dl className="drive-facts" aria-label="Driving facts">
      <div><dt>Drive</dt><dd>{distanceLine(f, metric)}</dd></div>
      <div><dt>Average speed</dt><dd>{speedLine(f, metric)}</dd></div>
      <div><dt>Fuel price</dt><dd>${f.gasPerGal.toFixed(2)} a gallon, {link(src.gas)}</dd></div>
      <div><dt>Fuel economy</dt><dd>{f.mpg} mpg, {link(src.mpg)}</dd></div>
      {lines.map((l) => <div key={l.label}><dt>{l.label}</dt><dd>{usd(l.amount)}, {link(src[l.source])}</dd></div>)}
    </dl>
  )
}

interface Props {
  hikeId: string
  filters: FilterState
  update: (patch: Partial<FilterState>) => void
  travel: Travel | null
  costs: (TripCost | null)[]
  travellers: number
  nights: number
  mode: TravelMode
  onTravellers: (n: number) => void
  onNights: (n: number) => void
  onMode: (m: TravelMode) => void
}

export function CostSection({ hikeId, filters, update, travel, costs, travellers, nights, mode, onTravellers, onNights, onMode }: Props) {
  const { data, index } = useData()
  // the row in focus: a part of the trip ('transport', 'lodging', ..., 'total') or a way of getting there ('mode-fly', 'mode-drive')
  const [active, setActive] = useState<string | null>(null)
  const hike = index.hikeById.get(hikeId)
  const row = filters.from ? costFor(index, hikeId, filters.from, filters.q) : null
  const rows = filters.from ? partSpreads(costs) : null
  const rowsByQuarter = filters.from ? ([1, 2, 3, 4] as Quarter[]).map((q) => costFor(index, hikeId, filters.from!, q)) : []
  const modes = filters.from ? modeSpreads(rowsByQuarter, { travellers, nights }) : []
  const selectedCost = costs[filters.q - 1] ?? null
  const selectedRow = rowsByQuarter[filters.q - 1] ?? null
  const selectedModes = selectedRow
    ? {
        fly: tripCost(selectedRow, { travellers, nights, mode: 'fly' }),
        drive: tripCost(selectedRow, { travellers, nights, mode: 'drive' }),
      }
    : null
  const largestPart = selectedCost
    ? ([
        ['Transport', selectedCost.transport], ['Lodging', selectedCost.lodging], ['Food', selectedCost.food],
        ['Entry and permit', selectedCost.activity], ['Buffer and other', selectedCost.buffer],
      ] as const).reduce((largest, part) => part[1] > largest[1] ? part : largest)
    : null
  const answer = selectedCost && largestPart
    ? {
        title: `About ${usd(selectedCost.total)} in ${QUARTER_NAME[filters.q]}`,
        detail: `${largestPart[0]} is the biggest part, ${Math.round((largestPart[1] / selectedCost.total) * 100)}% of this trip.`,
      }
    : null
  const deltas = row ? whatIf(row, { travellers, nights, mode }, travel) : []
  const src = data.meta.cost_sources
  const close = () => {
    const el = active ? document.querySelector<HTMLButtonElement>(`.costspread [data-spread="${active}"]`) : null
    setActive(null)
    el?.focus()
  }
  const hrs = (m: TravelMode) => (travel ? `, ${(m === 'fly' ? travel.fly_drive_hr : travel.drive_hr).toFixed(1)} h` : '')
  // the detail under the chart: the four quarterly numbers behind the row, and the sources of its line items
  const activePart = active && (SPREAD_LABEL as Record<string, string>)[active] ? (active as SpreadPart) : null
  const activeSpread = active ? (rows?.find((r) => r.key === active)?.spread ?? modes.find((m) => `mode-${m.mode}` === active)?.total ?? null) : null
  const activeName = active ? (rows?.find((r) => r.key === active)?.label ?? (active.startsWith('mode-') ? `Whole trip, ${active === 'mode-fly' ? 'flying' : 'driving'}` : '')) : ''
  const activeLines: CostLine[] = activePart && activePart !== 'buffer' ? (costs[filters.q - 1]?.lines[activePart] ?? []) : []

  return (
    <section aria-labelledby="cost-h" className="costsec">
      <div className="cost-sh">
        <h2 id="cost-h">{answer ? answer.title : 'What it costs'}</h2>
        {answer && <p className="cost-ans" aria-live="polite">{answer.detail} A typical trip from past years, for {travellers} {travellers === 1 ? 'traveller' : 'travellers'} and {fmtNights(nights)}.</p>}
      </div>
      <div className="cost-grid">
        <div className="cost-card" onKeyDown={(e) => { if (e.key === 'Escape' && active) close() }}>
          {!filters.from || !rows ? (
            <p className="empty-cost">Pick a home city in the What if panel to see the typical cost and how much it varies between quarters.</p>
          ) : (
            <>
              <CostSpread rows={rows} modes={modes} mode={mode} selectedQuarter={filters.q} selectedCosts={selectedModes} active={active} onSelect={setActive} />
              <aside className="costdetail" aria-live="polite">
                {active && activeSpread ? (
                  <>
                    <div className="cd-head"><h3>{activeName}<span className="cd-amt">{usd(activeSpread.avg)} on average</span></h3><button type="button" className="icon-btn" aria-label="Close details" onClick={close}><Icon name="close" /></button></div>
                    <ul>
                      <li><span>Quarter by quarter</span><b>{activeSpread.quarters.map((q, i) => `Q${q} ${usd(activeSpread.values[i])}`).join(', ')}</b></li>
                      <li><span>Variance, in dollars squared</span><b>{Math.round(activeSpread.variance).toLocaleString('en-US')}</b><small>Standard deviation {usd(activeSpread.sd)}, {(activeSpread.cv * 100).toFixed(1)}% of the average.</small></li>
                      {activePart === 'buffer' && <li><span>A fixed 15% on top of everything else, for the unexpected</span></li>}
                      {activeLines.map((l) => {
                        const s = src[l.source]
                        return (
                          <li key={l.label}>
                            <span>{l.label}</span><b>{usd(l.amount)}</b>
                            {s && <small>Source: {s.url ? <a href={s.url} target="_blank" rel="noreferrer">{s.label}</a> : s.label}. {s.detail}</small>}
                          </li>
                        )
                      })}
                    </ul>
                    {activeLines.length > 0 && <p className="fine">Line items shown for {QUARTER_NAME[filters.q]}.</p>}
                  </>
                ) : (
                  <>
                    <h3>Pick a row</h3>
                    <p>Click or press Enter on a row to see its four quarterly numbers and where each comes from.</p>
                    {row && <p className="fine">{mode === 'fly' ? `Flight fare used in ${QUARTER_NAME[filters.q]}: ${usd(row.fare_one_way)} one way.` : `Drive: ${row.drive_mi.toLocaleString()} mi each way.`}</p>}
                  </>
                )}
              </aside>
            </>
          )}
        </div>
        <div className="cost-side">
        <div className="cost-panel">
          <h3 className="wi-h">What if</h3>
          <label className="wi-field">Home city
            <select className="select" value={filters.from ?? ''} onChange={(e) => update({ from: e.target.value || null })}>
              <option value="">Pick a city</option>
              {CITIES.map((c) => <option key={c.code} value={c.code}>{c.name} ({c.code})</option>)}
            </select>
          </label>
          <div className="wi-field">
            <span id="trav-l">Travellers</span>
            <span className="stepper" role="group" aria-labelledby="trav-l">
              <button type="button" aria-label="Fewer travellers" disabled={travellers <= 1} onClick={() => onTravellers(clamp(travellers - 1, 1, 12))}><Icon name="minus" /></button>
              <output aria-label={`${travellers} ${travellers === 1 ? 'traveller' : 'travellers'}`}>{travellers}</output>
              <button type="button" aria-label="More travellers" disabled={travellers >= 12} onClick={() => onTravellers(clamp(travellers + 1, 1, 12))}><Icon name="plus" /></button>
            </span>
          </div>
          <div className="wi-field">
            <span id="nights-l">Nights</span>
            <span className="stepper" role="group" aria-labelledby="nights-l">
              <button type="button" aria-label="Half a night fewer" disabled={nights <= 0} onClick={() => onNights(clamp(nights - 0.5, 0, 21))}><Icon name="minus" /></button>
              <output aria-label={fmtNights(nights)}>{fmtNightsNum(nights)}</output>
              <button type="button" aria-label="Half a night more" disabled={nights >= 21} onClick={() => onNights(clamp(nights + 0.5, 0, 21))}><Icon name="plus" /></button>
            </span>
          </div>
          <div className="wi-field wi-mode">
            <span id="mode-l">Getting there</span>
            <span className="seg2" role="group" aria-labelledby="mode-l">
              {(['fly', 'drive'] as const).map((m) => (
                <button key={m} type="button" aria-pressed={mode === m} onClick={() => onMode(m)}>{m === 'fly' ? 'Fly' : 'Drive'}{hrs(m)}{travel && travel.default_mode === m ? ' (shorter)' : ''}</button>
              ))}
            </span>
          </div>
          {deltas.length > 0 && (
            <dl className="wi-delta" aria-live="polite">
              {deltas.map((d) => (
                <div key={d.key}>
                  <dt>{d.label}</dt><dd className="num">{d.value}</dd>
                  {d.note && <dd className="wi-note">{d.note}</dd>}
                </div>
              ))}
            </dl>
          )}
          {mode === 'drive' && row && travel && <DriveFacts travel={travel} row={row} metric={filters.units === 'metric'} lines={costs[filters.q - 1]?.lines.transport ?? []} src={src} />}
          <p className="fine">Typical, from past data. Not a price quote.</p>
        </div>
        {filters.from && costs[filters.q - 1] && hike && (
          <CostReceipt
            hikeName={hike.name} parkName={hike.park_name} city={CITIES.find((c) => c.code === filters.from)?.name ?? filters.from} mode={mode}
            quarterLabel={`${QUARTERS[filters.q - 1].label}, ${QUARTERS[filters.q - 1].months}`} travellers={travellers} nights={nights} cost={costs[filters.q - 1]!} sources={src}
          />
        )}
        </div>
      </div>
    </section>
  )
}
