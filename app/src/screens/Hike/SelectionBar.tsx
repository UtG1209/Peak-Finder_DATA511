// "Your selection" (v2): the sticky bar under the hero. Quarter (URL `q`), month and checkpoint (the linked selection every chart reads),
// and a temperature display toggle. One tab stop per group; Left and Right step inside the quarter group. Look: selectionBar.css.
import { useMemo, useRef, type KeyboardEvent } from 'react'
import type { Hike, HikeMonth, Quarter } from '../../data/schema'
import { Icon } from '../../components/Icon'
import { CheckpointPicker } from './CheckpointPicker'
import { MONTH_NAMES, QUARTERS } from '../../lib/quarters'
import { stepMonth } from '../../lib/stepMonth'
import { checkpointLabel } from '../../lib/trail'
import { useFilters } from '../../lib/useFilters'
import { defaultStartMin, formatClock, speedFactorFor, timeline } from '../../models/checkpoints'
import type { Units } from '../../lib/units'
import { useSelection } from './selectionContext'
import { useProfile } from './useProfile'
import './selectionBar.css'

interface Props {
  hike: Hike
  /** The three months of each quarter, index 0 = Q1 (the middle month's sunrise sets the default start time). */
  quarterMonths: HikeMonth[][]
}

export function SelectionBar({ hike, quarterMonths }: Props) {
  const [filters, update] = useFilters()
  const { month, setMonth, checkpoint, checkpointDir, setCheckpoint, startOverride, speedKmh } = useSelection()
  const profile = useProfile(hike.id)
  const qInfo = QUARTERS[filters.q - 1]
  const segRef = useRef<HTMLDivElement>(null)

  const mid = quarterMonths[filters.q - 1]?.[1]
  // every checkpoint with its clock time going up, at the chosen (or default) start and speed: the options of the checkpoint dropdown
  const cpOptions = useMemo(() => {
    if (!profile || profile.checkpoints.length < 2 || !mid) return []
    const tl = timeline(profile, startOverride ?? defaultStartMin(mid.sunrise), hike.route_type === 'out-and-back', speedFactorFor(speedKmh))
    // every stop of the day in order, the way back included: option i is the i-th timeline event
    const round = tl.some((e) => e.dir === 'down')
    return tl.map((e, i) => ({
      i,
      cp: profile.checkpoints.findIndex((c) => c.id === e.checkpoint.id),
      dir: e.dir,
      text: `${checkpointLabel(e.checkpoint.id)} ${e.checkpoint.name}, ${formatClock(e.time)}${round && e.dir === 'down' ? ', coming back' : round && e.checkpoint.dist_m !== Math.max(...profile.checkpoints.map((c) => c.dist_m)) ? ', going up' : ''}`,
    }))
  }, [profile, mid, startOverride, speedKmh, hike.route_type])

  const onSegKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const q = (((filters.q - 1 + (e.key === 'ArrowRight' ? 1 : 3)) % 4) + 1) as Quarter
    update({ q })
    requestAnimationFrame(() => segRef.current?.querySelector<HTMLButtonElement>(`[data-q="${q}"]`)?.focus())
  }

  const tempUnits: Units = filters.tempUnits ?? filters.units

  return (
    <div className="selbar" role="region" aria-label="Your selection">
      <b className="selbar-title">Your selection</b>
      <div className="selbar-grp">
        <span className="selbar-lab" id="selbar-q">Quarter</span>
        <div className="selbar-seg" role="group" aria-labelledby="selbar-q" ref={segRef} onKeyDown={onSegKey}>
          {QUARTERS.map(({ q, label, months }) => (
            <button key={q} type="button" data-q={q} aria-pressed={filters.q === q} tabIndex={filters.q === q ? 0 : -1}
              aria-label={`${label}, ${months}`} onClick={() => update({ q })}>{label}</button>
          ))}
        </div>
      </div>
      <div className="selbar-grp">
        <span className="selbar-lab">Month</span>
        <button type="button" className="selbar-ico" aria-label="Previous month" onClick={() => setMonth(stepMonth(qInfo.monthNumbers, month, -1))}><Icon name="arrow-left" /></button>
        <output className="selbar-month" aria-live="polite">{month ? MONTH_NAMES[month - 1] : `Whole ${qInfo.label}`}</output>
        <button type="button" className="selbar-ico" aria-label="Next month" onClick={() => setMonth(stepMonth(qInfo.monthNumbers, month, 1))}><Icon name="arrow-right" /></button>
      </div>
      {cpOptions.length > 0 && checkpoint != null && (
        <div className="selbar-grp selbar-cp">
          <span className="selbar-lab" id="selbar-cp-l">Checkpoint</span>
          <CheckpointPicker options={cpOptions} value={Math.max(0, cpOptions.findIndex((o) => o.cp === checkpoint && o.dir === checkpointDir) === -1 ? cpOptions.findIndex((o) => o.cp === checkpoint) : cpOptions.findIndex((o) => o.cp === checkpoint && o.dir === checkpointDir))} onChange={(ei) => setCheckpoint(cpOptions[ei].cp, cpOptions[ei].dir)} labelledBy="selbar-cp-l"
            title={startOverride == null ? 'Clock time going up, at the default start (1 hour after sunrise)' : 'Clock time going up, at the start time you chose'} />
        </div>
      )}
      <button
        type="button"
        className="selbar-unit"
        aria-label={`Show °${tempUnits === 'metric' ? 'F' : 'C'} (${tempUnits === 'metric' ? 'Fahrenheit' : 'Celsius'})`}
        aria-pressed={tempUnits === 'metric'}
        onClick={() => update({ tempUnits: tempUnits === 'metric' ? 'us' : 'metric' })}
      >
        Show °{tempUnits === 'metric' ? 'F' : 'C'}
      </button>
    </div>
  )
}
